"""Create repeatable development tables and bookings. Refuses DEBUG=False."""

from datetime import timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from reservations.models import Reservation, ReservationStatus, ReservationStatusEvent, Table

KARACHI = ZoneInfo('Asia/Karachi')
SAMPLE_NOTE = 'DEV SAMPLE: seed_demo_reservations'
TABLES = (
    ('Demo Table 1', 2),
    ('Demo Table 2', 4),
    ('Demo Table 3', 6),
)


class Command(BaseCommand):
    help = 'Create sample tables and reservations for development. Refuses to run unless DEBUG=True.'

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('This command only runs in development (DEBUG=True).')

        User = get_user_model()
        customer = User.objects.filter(username='customer_demo', role='customer').first()
        if customer is None:
            raise CommandError('Run `python manage.py seed_demo_users` first to create customer_demo.')

        with transaction.atomic():
            tables = []
            for label, capacity in TABLES:
                table, _ = Table.objects.get_or_create(label=label, defaults={'capacity': capacity})
                tables.append(table)

            now = timezone.localtime(timezone.now(), KARACHI)
            first_start = now + timedelta(minutes=90)
            first_start = first_start.replace(second=0, microsecond=0)
            first_start += timedelta(minutes=(-first_start.minute) % 15)
            while first_start <= now:
                first_start += timedelta(minutes=15)
            second_start = first_start + timedelta(minutes=120)

            examples = (
                (tables[0], customer, 2, first_start, ReservationStatus.REQUESTED, 'A customer account booking.'),
                (tables[1], None, 4, first_start, ReservationStatus.CONFIRMED, 'A staff phone booking.'),
                (tables[0], None, 2, second_start, ReservationStatus.REQUESTED, 'A second booking for table workflow testing.'),
            )
            created_count = 0
            for table, user, party_size, starts_at, status, notes in examples:
                reservation, created = Reservation.objects.get_or_create(
                    notes=f'{SAMPLE_NOTE}: {notes}',
                    defaults={
                        'table': table,
                        'user': user,
                        'party_size': party_size,
                        'starts_at': starts_at,
                        'ends_at': starts_at + timedelta(minutes=90),
                        'status': status,
                        'contact_name': user.get_full_name() or user.username if user else 'Demo caller',
                        'contact_phone': '+923001234567' if user else '+923009876543',
                    },
                )
                if created:
                    created_count += 1
                    ReservationStatusEvent.objects.create(
                        reservation=reservation, to_status=status, changed_by=user,
                    )

        self.stdout.write(self.style.SUCCESS(
            f'Demo floor ready: {len(tables)} tables and {created_count} new reservations. '
            'Sample records are marked DEV SAMPLE.'
        ))
