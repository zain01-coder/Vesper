from decimal import Decimal

from django.core.management import call_command
from django.db.models import ProtectedError
from django.test import TestCase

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

    def test_unconfigured_settings_do_not_accept_orders(self):
        settings = RestaurantSettings.load()
        self.assertFalse(settings.is_accepting_orders)
        self.assertEqual(settings.tax_rate, 0)
        self.assertEqual(settings.delivery_fee, 0)
        self.assertIsNone(settings.free_delivery_threshold)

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
