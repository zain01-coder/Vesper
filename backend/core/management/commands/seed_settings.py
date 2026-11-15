from decimal import Decimal

from django.core.management.base import BaseCommand

from core.models import RestaurantSettings
from core.sample_data import SAMPLE_SETTINGS


class Command(BaseCommand):
    help = (
        'Fill the restaurant settings with SAMPLE values (development data, not real pricing). '
        'Leaves existing configured settings alone unless --force is given.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--force', action='store_true', help='Overwrite settings that are already configured.'
        )

    def handle(self, *args, **options):
        settings = RestaurantSettings.load()
        configured = (
            settings.is_accepting_orders
            or settings.tax_rate
            or settings.delivery_fee
            or settings.free_delivery_threshold is not None
        )
        if configured and not options['force']:
            self.stdout.write('Restaurant settings are already configured. Left unchanged.')
            return

        settings.tax_rate = Decimal(SAMPLE_SETTINGS['tax_rate'])
        settings.delivery_fee = Decimal(SAMPLE_SETTINGS['delivery_fee'])
        settings.free_delivery_threshold = Decimal(SAMPLE_SETTINGS['free_delivery_threshold'])
        settings.is_accepting_orders = SAMPLE_SETTINGS['is_accepting_orders']
        settings.save()
        self.stdout.write(
            self.style.SUCCESS(
                'Seeded SAMPLE restaurant settings: '
                f'tax {settings.tax_rate}, delivery fee {settings.delivery_fee}, '
                f'free delivery from {settings.free_delivery_threshold}. Confirm real values.'
            )
        )
