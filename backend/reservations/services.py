from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError

from core.models import OpeningHours, RestaurantSettings
from .models import ACTIVE_STATUSES, Reservation, ReservationStatus, ReservationStatusEvent, Table

KARACHI = ZoneInfo('Asia/Karachi')
MAX_DURATION_MINUTES = 480
TRANSITIONS = {
    ReservationStatus.REQUESTED: {ReservationStatus.CONFIRMED, ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW},
    ReservationStatus.CONFIRMED: {ReservationStatus.SEATED, ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW},
    ReservationStatus.SEATED: {ReservationStatus.COMPLETED},
    ReservationStatus.COMPLETED: set(), ReservationStatus.CANCELLED: set(), ReservationStatus.NO_SHOW: set(),
}


class SlotTaken(APIException):
    status_code = 409
    default_detail = 'That time was just taken. Please choose another available time.'
    default_code = 'reservation_slot_taken'


def local_window(day, hours):
    opening = datetime.combine(day, hours.opens_at, KARACHI)
    closing_day = day + timedelta(days=1) if hours.closes_at <= hours.opens_at else day
    closing = datetime.combine(closing_day, hours.closes_at, KARACHI)
    return opening, closing


def windows_touching_day(day):
    """Opening intervals which overlap the requested Karachi calendar day."""
    day_start = datetime.combine(day, time.min, KARACHI)
    day_end = day_start + timedelta(days=1)
    result = []
    for business_day in (day - timedelta(days=1), day):
        hours = OpeningHours.objects.filter(weekday=business_day.weekday(), is_closed=False).first()
        if not hours:
            continue
        start, end = local_window(business_day, hours)
        if start < day_end and end > day_start:
            result.append((max(start, day_start), min(end, day_end), start, end))
    return result


def booking_window_for(start, end):
    local_start = timezone.localtime(start, KARACHI)
    for _, _, window_start, window_end in windows_touching_day(local_start.date()):
        if window_start <= local_start < window_end and end <= window_end:
            return True
    return False


def validate_booking(start, party_size, duration_minutes, *, now=None):
    rules = RestaurantSettings.load()
    now = now or timezone.now()
    if not timezone.is_aware(start):
        raise ValidationError({'starts_at': ['A timezone-aware start time is required.']})
    start = start.astimezone(KARACHI)
    if party_size < 1 or party_size > rules.maximum_party_size:
        raise ValidationError({'party_size': [f'Party size must be between 1 and {rules.maximum_party_size}.']})
    if duration_minutes < 15 or duration_minutes > MAX_DURATION_MINUTES:
        raise ValidationError({'duration_minutes': ['Duration must be between 15 minutes and 8 hours.']})
    now_local = now.astimezone(KARACHI)
    if start < now_local + timedelta(minutes=rules.minimum_lead_minutes):
        raise ValidationError({'starts_at': ['Choose a time after the minimum booking lead time.']})
    if start.date() > now_local.date() + timedelta(days=rules.booking_window_days):
        raise ValidationError({'starts_at': ['This date is outside the booking window.']})
    end = start + timedelta(minutes=duration_minutes)
    if not booking_window_for(start, end):
        raise ValidationError({'starts_at': ['That time is outside opening hours or the restaurant is closed.']})
    return start, end, rules


def _free_tables(start, end, party_size, *, lock=False):
    tables = Table.objects.filter(is_active=True, capacity__gte=party_size).order_by('capacity', 'label', 'id')
    if lock:
        tables = tables.select_for_update()
    busy = set(Reservation.objects.filter(
        table__in=tables, status__in=ACTIVE_STATUSES,
        starts_at__lt=end, ends_at__gt=start,
    ).values_list('table_id', flat=True))
    return [table for table in tables if table.id not in busy]


def availability(day, party_size, duration_minutes=None):
    rules = RestaurantSettings.load()
    duration_minutes = duration_minutes or rules.default_dining_minutes
    if party_size < 1 or party_size > rules.maximum_party_size:
        raise ValidationError({'party_size': [f'Party size must be between 1 and {rules.maximum_party_size}.']})
    slots, now = [], timezone.now()
    for visible_start, visible_end, window_start, window_end in windows_touching_day(day):
        slot = window_start
        while slot < window_end:
            if visible_start <= slot < visible_end:
                end = slot + timedelta(minutes=duration_minutes)
                if end <= window_end and slot >= now + timedelta(minutes=rules.minimum_lead_minutes):
                    free = _free_tables(slot, end, party_size)
                    if free:
                        slots.append(slot)
            slot += timedelta(minutes=rules.booking_slot_minutes)
    return sorted(set(slots))


def create_reservation(*, user, start, party_size, contact_phone, contact_name='', notes='', duration_minutes=None):
    rules = RestaurantSettings.load()
    duration_minutes = duration_minutes or rules.default_dining_minutes
    start, end, _ = validate_booking(start, party_size, duration_minutes)
    # Lock candidate table rows. Concurrent service requests serialize here; the DB
    # exclusion constraint also protects against all writers which bypass this service.
    with transaction.atomic():
        tables = list(Table.objects.filter(is_active=True, capacity__gte=party_size).order_by('capacity', 'label', 'id').select_for_update())
        busy = set(Reservation.objects.filter(table__in=tables, status__in=ACTIVE_STATUSES,
            starts_at__lt=end, ends_at__gt=start).values_list('table_id', flat=True))
        for table in tables:
            if table.id in busy:
                continue
            try:
                with transaction.atomic():
                    reservation = Reservation.objects.create(
                        user=user, table=table, party_size=party_size, starts_at=start,
                        ends_at=end, status=ReservationStatus.REQUESTED,
                        contact_phone=contact_phone, contact_name=contact_name, notes=notes,
                    )
                    ReservationStatusEvent.objects.create(reservation=reservation, to_status=reservation.status, changed_by=user)
                return reservation
            except IntegrityError:
                continue
    raise SlotTaken()


def change_status(reservation_id, to_status, actor):
    with transaction.atomic():
        reservation = Reservation.objects.select_for_update().get(pk=reservation_id)
        if to_status not in TRANSITIONS[reservation.status]:
            raise ValidationError({'status': [f'Cannot move a {reservation.get_status_display().lower()} reservation to {ReservationStatus(to_status).label.lower()}.']})
        previous = reservation.status
        reservation.status = to_status
        reservation.save(update_fields=('status',))
        ReservationStatusEvent.objects.create(reservation=reservation, from_status=previous, to_status=to_status, changed_by=actor)
    return reservation


def reassign_table(reservation_id, table_id, actor):
    with transaction.atomic():
        reservation = Reservation.objects.select_for_update().get(pk=reservation_id)
        table = Table.objects.select_for_update().filter(pk=table_id, is_active=True, capacity__gte=reservation.party_size).first()
        if not table:
            raise ValidationError({'table': ['Choose an active table with enough seats.']})
        if Reservation.objects.filter(table=table, status__in=ACTIVE_STATUSES,
                starts_at__lt=reservation.ends_at, ends_at__gt=reservation.starts_at).exclude(pk=reservation.pk).exists():
            raise SlotTaken()
        reservation.table = table
        reservation.save(update_fields=('table',))
    return reservation


def deactivate_table(table_id, *, future_plan=None):
    """Deactivate a table only after its future active bookings have a safe plan."""
    with transaction.atomic():
        source = Table.objects.select_for_update().get(pk=table_id)
        now = timezone.now()
        future = list(Reservation.objects.select_for_update().filter(
            table=source, starts_at__gte=now, status__in=ACTIVE_STATUSES,
        ).order_by('starts_at', 'id'))
        if future and future_plan != 'reassign':
            raise ValidationError({
                'future_plan': [
                    f'{len(future)} future reservation(s) use this table. Review the warning and choose automatic reassignment.'
                ]
            })

        candidates = list(Table.objects.select_for_update().filter(is_active=True)
                          .exclude(pk=source.pk).order_by('capacity', 'label', 'id'))
        for reservation in future:
            placed = False
            for candidate in candidates:
                if candidate.capacity < reservation.party_size:
                    continue
                conflict = Reservation.objects.filter(
                    table=candidate, status__in=ACTIVE_STATUSES,
                    starts_at__lt=reservation.ends_at, ends_at__gt=reservation.starts_at,
                ).exclude(pk=reservation.pk).exists()
                if conflict:
                    continue
                try:
                    with transaction.atomic():
                        reservation.table = candidate
                        reservation.save(update_fields=('table',))
                    placed = True
                    break
                except IntegrityError:
                    continue
            if not placed:
                raise ValidationError({
                    'future_plan': [
                        f'Reservation {reservation.pk} has no conflict-free active table with enough seats. The table remains active.'
                    ]
                })

        source.is_active = False
        source.save(update_fields=('is_active',))
    return source

