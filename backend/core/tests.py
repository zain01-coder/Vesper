from decimal import Decimal

from django.core.management import call_command
from django.db.models import ProtectedError
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Role, User
from .models import OpeningHours
from .models import RestaurantSettings
from .sample_data import SAMPLE_SETTINGS


class RestaurantSettingsTests(TestCase):
    def test_there_is_only_ever_one_row(self):
        first = RestaurantSettings.load()
        second = RestaurantSettings(tax_rate=Decimal('0.05'))
        second.save()
        self.assertEqual(RestaurantSettings.objects.count(), 1)
        self.assertEqual(RestaurantSettings.load().tax_rate, Decimal('0.0500'))
        with self.assertRaises(ProtectedError):
            first.delete()

    def test_sample_defaults_accept_orders_and_leave_pricing_unconfirmed(self):
        settings = RestaurantSettings.load()
        self.assertTrue(settings.is_accepting_orders)
        self.assertEqual(settings.tax_rate, 0)
        self.assertEqual(settings.delivery_fee, 0)
        self.assertIsNone(settings.free_delivery_threshold)
        hours = OpeningHours(weekday=5)
        self.assertFalse(hours.is_closed)
        self.assertEqual(hours.opens_at, '17:00')
        self.assertEqual(hours.closes_at, '23:00')

    @override_settings(DEBUG=True)
    def test_seed_fills_sample_values_but_never_overwrites_real_ones(self):
        call_command('seed_settings', verbosity=0)
        settings = RestaurantSettings.load()
        self.assertEqual(settings.tax_rate, Decimal(SAMPLE_SETTINGS['tax_rate']))
        self.assertEqual(settings.delivery_fee, Decimal(SAMPLE_SETTINGS['delivery_fee']))
        self.assertTrue(settings.is_accepting_orders)

        settings.delivery_fee = Decimal('275.00')
        settings.save()
        call_command('seed_settings', verbosity=0)
        self.assertEqual(RestaurantSettings.load().delivery_fee, Decimal('275.00'))
        call_command('seed_settings', '--force', verbosity=0)
        self.assertEqual(
            RestaurantSettings.load().delivery_fee, Decimal(SAMPLE_SETTINGS['delivery_fee'])
        )


class BookingRulesEndpointTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username='hours-manager', email='hours-manager@example.test', password='pass12345', role=Role.MANAGER
        )
        self.admin = User.objects.create_user(
            username='hours-admin', email='hours-admin@example.test', password='pass12345', role=Role.ADMIN
        )
        for weekday in range(7):
            OpeningHours.objects.update_or_create(weekday=weekday, defaults={'is_closed': True})
        RestaurantSettings.load()

    def test_manager_can_read_but_only_admin_can_change_booking_rules(self):
        client = APIClient()
        client.force_authenticate(self.manager)
        response = client.get('/api/settings/booking-rules/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['opening_hours']), 7)
        self.assertFalse(response.data['require_verified_email_to_order'])
        denied = client.put('/api/settings/booking-rules/', response.data, format='json')
        self.assertEqual(denied.status_code, 403)

        client.force_authenticate(self.admin)
        response.data['maximum_party_size'] = 9
        response.data['require_verified_email_to_order'] = True
        updated = client.put('/api/settings/booking-rules/', response.data, format='json')
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['maximum_party_size'], 9)
        self.assertTrue(updated.data['require_verified_email_to_order'])

    def test_equal_open_and_close_times_are_rejected_for_an_open_day(self):
        client = APIClient()
        client.force_authenticate(self.admin)
        payload = client.get('/api/settings/booking-rules/').data
        payload['opening_hours'][2].update({'is_closed': False, 'opens_at': '18:00', 'closes_at': '18:00'})
        response = client.put('/api/settings/booking-rules/', payload, format='json')
        self.assertEqual(response.status_code, 400)
