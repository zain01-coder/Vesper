from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import RangeOperators
from django.db import models
from django.db.models import F, Q, Func


class Table(models.Model):
    label = models.CharField(max_length=40, unique=True)
    capacity = models.PositiveSmallIntegerField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ('capacity', 'label')
        constraints = [models.CheckConstraint(condition=Q(capacity__gte=1), name='reservation_table_capacity_positive')]

    def __str__(self):
        return f'{self.label} ({self.capacity})'


class ReservationStatus(models.TextChoices):
    REQUESTED = 'requested', 'Requested'
    CONFIRMED = 'confirmed', 'Confirmed'
    SEATED = 'seated', 'Seated'
    COMPLETED = 'completed', 'Completed'
    CANCELLED = 'cancelled', 'Cancelled'
    NO_SHOW = 'no_show', 'No show'


ACTIVE_STATUSES = (ReservationStatus.REQUESTED, ReservationStatus.CONFIRMED, ReservationStatus.SEATED)


class Reservation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='reservations')
    table = models.ForeignKey(Table, on_delete=models.PROTECT, related_name='reservations')
    party_size = models.PositiveSmallIntegerField()
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    status = models.CharField(max_length=12, choices=ReservationStatus.choices, default=ReservationStatus.REQUESTED)
    contact_name = models.CharField(max_length=120, blank=True)
    contact_phone = models.CharField(max_length=20)
    notes = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('starts_at', 'id')
        constraints = [
            models.CheckConstraint(condition=Q(party_size__gte=1), name='reservation_party_positive'),
            models.CheckConstraint(condition=Q(ends_at__gt=F('starts_at')), name='reservation_end_after_start'),
            ExclusionConstraint(
                name='reservation_no_active_table_overlap',
                expressions=[
                    (F('table'), RangeOperators.EQUAL),
                    (Func(F('starts_at'), F('ends_at'), function='TSTZRANGE'), RangeOperators.OVERLAPS),
                ],
                condition=Q(status__in=ACTIVE_STATUSES),
            ),
        ]
        indexes = [models.Index(fields=('starts_at', 'status'), name='reservation_day_status_idx')]

    def __str__(self):
        return f'{self.table} at {self.starts_at:%Y-%m-%d %H:%M}'


class ReservationStatusEvent(models.Model):
    reservation = models.ForeignKey(Reservation, on_delete=models.CASCADE, related_name='events')
    from_status = models.CharField(max_length=12, choices=ReservationStatus.choices, blank=True)
    to_status = models.CharField(max_length=12, choices=ReservationStatus.choices)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('created_at', 'id')

