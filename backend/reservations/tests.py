from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time, timedelta
from threading import Barrier
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection, IntegrityError, transaction
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Role
from core.models import OpeningHours, RestaurantSettings
from .models import Reservation, ReservationStatus, Table

KARACHI = ZoneInfo('Asia/Karachi')
User = get_user_model()


class ReservationAPITests(TestCase):
    def setUp(self):
        self.customer = User.objects.create_user(username='guest', email='guest@example.test', password='pass12345')
        self.manager = User.objects.create_user(username='manager', email='manager@example.test', password='pass12345', role=Role.MANAGER)
        self.other = User.objects.create_user(username='other', email='other@example.test', password='pass12345')
        self.settings = RestaurantSettings.load()
        self.settings.maximum_party_size = 6
        self.settings.minimum_lead_minutes = 0
        self.settings.booking_window_days = 30
        self.settings.cancellation_cutoff_hours = 4
        self.settings.default_dining_minutes = 90
        self.settings.save()
        for weekday in range(7):
            OpeningHours.objects.create(weekday=weekday, is_closed=False, opens_at=time(0), closes_at=time(23, 59))
        self.day = timezone.localtime(timezone.now(), KARACHI).date() + timedelta(days=3)
        self.start = datetime.combine(self.day, time(12, 0), KARACHI)
        self.table = Table.objects.create(label='T1', capacity=4)
        self.client = APIClient()
        self.client.force_authenticate(self.customer)

    def payload(self, start=None, **overrides):
        data = {'starts_at': (start or self.start).isoformat(), 'party_size': 2, 'contact_phone': '+923001234567'}
        data.update(overrides)
        return data

    def test_smallest_fitting_table_assigned(self):
        Table.objects.create(label='T3', capacity=3)
        response = self.client.post('/api/reservations/', self.payload(), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['table_label'], 'T3')

    def test_back_to_back_is_allowed_and_overlap_rejected_by_database(self):
        first = Reservation.objects.create(user=self.customer, table=self.table, party_size=2, starts_at=self.start, ends_at=self.start + timedelta(hours=1), contact_phone='1234567')
        Reservation.objects.create(user=self.customer, table=self.table, party_size=2, starts_at=first.ends_at, ends_at=first.ends_at + timedelta(hours=1), contact_phone='1234567')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Reservation.objects.create(user=self.customer, table=self.table, party_size=2, starts_at=self.start + timedelta(minutes=30), ends_at=self.start + timedelta(hours=2), contact_phone='1234567')

    def test_booking_validation_boundaries(self):
        cases = [
            (self.start.replace(hour=23, minute=58), 2),
            (self.start, 7),
            (timezone.now().astimezone(KARACHI) - timedelta(minutes=10), 2),
            (datetime.combine(self.day + timedelta(days=31), time(12), KARACHI), 2),
        ]
        for start, party in cases:
            response = self.client.post('/api/reservations/', self.payload(start, party_size=party), format='json')
            self.assertEqual(response.status_code, 400)

    def test_closed_day_and_late_night_window(self):
        OpeningHours.objects.filter(weekday=self.day.weekday()).update(is_closed=True)
        response = self.client.get('/api/reservations/availability/', {'date': self.day.isoformat(), 'party_size': 2})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['slots'], [])
        previous = self.day - timedelta(days=1)
        OpeningHours.objects.filter(weekday=previous.weekday()).update(is_closed=False, opens_at=time(22), closes_at=time(2))
        response = self.client.get('/api/reservations/availability/', {'date': self.day.isoformat(), 'party_size': 2})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(any('T00:30:00+05:00' in slot for slot in response.data['slots']))
        midnight = datetime.combine(self.day, time(0, 30), KARACHI)
        booking = self.client.post('/api/reservations/', self.payload(midnight), format='json')
        self.assertEqual(booking.status_code, 201)

    def test_minimum_lead_time_is_enforced(self):
        self.settings.minimum_lead_minutes = 90
        self.settings.save()
        close = timezone.localtime(timezone.now(), KARACHI) + timedelta(minutes=30)
        response = self.client.post('/api/reservations/', self.payload(close), format='json')
        self.assertEqual(response.status_code, 400)

    def test_owner_only_access_and_cancellation_cutoff(self):
        created = self.client.post('/api/reservations/', self.payload(), format='json')
        reservation_id = created.data['id']
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f'/api/reservations/{reservation_id}/').status_code, 404)
        self.assertEqual(self.client.post(f'/api/reservations/{reservation_id}/cancel/').status_code, 404)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(f'/api/reservations/{reservation_id}/cancel/').status_code, 200)
        reservation = Reservation.objects.get(pk=reservation_id)
        reservation.starts_at = timezone.now() + timedelta(hours=1)
        reservation.ends_at = reservation.starts_at + timedelta(minutes=90)
        reservation.status = ReservationStatus.CONFIRMED
        reservation.save()
        self.assertEqual(self.client.post(f'/api/reservations/{reservation_id}/cancel/').status_code, 400)

    def test_role_permissions_and_status_state_machine(self):
        response = self.client.post('/api/reservations/', self.payload(), format='json')
        reservation_id = response.data['id']
        self.assertEqual(self.client.get('/api/reservations/staff/day/').status_code, 403)
        self.client.force_authenticate(self.manager)
        moved = self.client.post(f'/api/reservations/staff/{reservation_id}/status/', {'status': 'confirmed'}, format='json')
        self.assertEqual(moved.status_code, 200)
        illegal = self.client.post(f'/api/reservations/staff/{reservation_id}/status/', {'status': 'completed'}, format='json')
        self.assertEqual(illegal.status_code, 400)
        self.assertEqual(self.client.get('/api/reservations/staff/day/').status_code, 200)

    def test_staff_reassignment_rejects_conflicting_table(self):
        first = self.client.post('/api/reservations/', self.payload(), format='json').data
        second_table = Table.objects.create(label='T2', capacity=4)
        # Create a conflicting reservation on the target table through staff phone booking.
        self.client.force_authenticate(self.manager)
        body = self.payload()
        body['contact_name'] = 'Phone guest'
        body['contact_phone'] = '+923001234568'
        phone = self.client.post('/api/reservations/staff/phone/', body, format='json')
        self.assertEqual(phone.status_code, 201)
        # The second booking normally takes T2, leaving a table conflict check on reassignment.
        second = phone.data['id']
        result = self.client.post(f'/api/reservations/staff/{first["id"]}/table/', {'table': second_table.id}, format='json')
        self.assertEqual(result.status_code, 409)

    def test_manager_phone_booking_move_seat_complete_and_refuse_conflict(self):
        second_table = Table.objects.create(label='T2', capacity=4)
        self.client.force_authenticate(self.manager)
        body = self.payload()
        body.update({'contact_name': 'Phone guest', 'contact_phone': '+923001234568'})
        created = self.client.post('/api/reservations/staff/phone/', body, format='json')
        self.assertEqual(created.status_code, 201)
        reservation_id = created.data['id']
        self.assertEqual(created.data['table_label'], 'T1')
        self.assertIn('confirmed', created.data['allowed_next_statuses'])

        moved = self.client.post(f'/api/reservations/staff/{reservation_id}/table/', {'table': second_table.id}, format='json')
        self.assertEqual(moved.status_code, 200)
        self.assertEqual(moved.data['table_label'], 'T2')
        confirmed = self.client.post(f'/api/reservations/staff/{reservation_id}/status/', {'status': 'confirmed'}, format='json')
        self.assertEqual(confirmed.status_code, 200)
        seated = self.client.post(f'/api/reservations/staff/{reservation_id}/status/', {'status': 'seated'}, format='json')
        self.assertEqual(seated.status_code, 200)

        # Remove the now-unused alternative so a conflicting phone booking has no fallback.
        self.client.patch(f'/api/reservations/tables/{self.table.id}/', {'is_active': False}, format='json')
        conflict = self.client.post('/api/reservations/staff/phone/', body, format='json')
        self.assertEqual(conflict.status_code, 409)

        completed = self.client.post(f'/api/reservations/staff/{reservation_id}/status/', {'status': 'completed'}, format='json')
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.data['allowed_next_statuses'], [])

    def test_table_deactivation_requires_plan_and_reassigns_future_bookings(self):
        alternate = Table.objects.create(label='T2', capacity=4)
        created = self.client.post('/api/reservations/', self.payload(), format='json')
        self.assertEqual(created.status_code, 201)
        self.client.force_authenticate(self.manager)

        missing_plan = self.client.patch(f'/api/reservations/tables/{self.table.id}/', {'is_active': False}, format='json')
        self.assertEqual(missing_plan.status_code, 400)
        self.assertIn('future_plan', missing_plan.data['error']['fields'])

        moved = self.client.patch(
            f'/api/reservations/tables/{self.table.id}/',
            {'is_active': False, 'future_plan': 'reassign'}, format='json',
        )
        self.assertEqual(moved.status_code, 200)
        self.assertFalse(moved.data['is_active'])
        self.assertEqual(Reservation.objects.get(pk=created.data['id']).table_id, alternate.id)


class ReservationConcurrencyTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        if connection.vendor != 'postgresql':
            self.skipTest('The exclusion constraint concurrency guarantee requires PostgreSQL.')
        self.customer = User.objects.create_user(username='concurrent', email='concurrent@example.test', password='pass12345')
        rules = RestaurantSettings.load()
        rules.maximum_party_size = 4
        rules.minimum_lead_minutes = 0
        rules.booking_window_days = 30
        rules.save()
        for weekday in range(7):
            OpeningHours.objects.create(weekday=weekday, is_closed=False, opens_at=time(0), closes_at=time(23, 59))
        self.table = Table.objects.create(label='LAST', capacity=4)
        day = timezone.localtime(timezone.now(), KARACHI).date() + timedelta(days=2)
        self.start = datetime.combine(day, time(12), KARACHI)

    def test_simultaneous_http_requests_for_last_table_have_one_winner(self):
        from rest_framework_simplejwt.tokens import AccessToken
        token = str(AccessToken.for_user(self.customer))
        count = 10
        barrier = Barrier(count)

        def submit(_):
            close_old_connections()
            client = APIClient()
            barrier.wait(timeout=10)
            try:
                response = client.post('/api/reservations/', {
                    'starts_at': self.start.isoformat(), 'party_size': 4, 'contact_phone': '+923001234567',
                }, format='json', HTTP_AUTHORIZATION=f'Bearer {token}')
                return response.status_code
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=count) as pool:
            statuses = list(pool.map(submit, range(count)))
        self.assertEqual(statuses.count(201), 1, statuses)
        self.assertEqual(statuses.count(409), count - 1, statuses)
        self.assertEqual(Reservation.objects.filter(table=self.table, starts_at=self.start).count(), 1)
