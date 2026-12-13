from decimal import Decimal

from django.conf import settings as django_settings
from django.core.management.base import BaseCommand, CommandError

from core.models import OpeningHours, RestaurantSettings
from core.sample_data import SAMPLE_SETTINGS


class Command(BaseCommand):
    help = (
        'Fill the restaurant settings with SAMPLE values (DEBUG only; not real pricing). '
        'Leaves existing configured settings alone unless --force is given.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--force', action='store_true', help='Overwrite settings that are already configured.'
        )

    def handle(self, *args, **options):
        if not django_settings.DEBUG:
            raise CommandError('This SAMPLE command only runs when DEBUG is true.')
        settings = RestaurantSettings.load()
        configured = settings.tax_rate or settings.delivery_fee or settings.free_delivery_threshold is not None
        if configured and not options['force']:
            self.stdout.write('Restaurant settings are already configured. Left settings unchanged.')
        else:
            settings.tax_rate = Decimal(SAMPLE_SETTINGS['tax_rate'])
            settings.delivery_fee = Decimal(SAMPLE_SETTINGS['delivery_fee'])
            settings.free_delivery_threshold = Decimal(SAMPLE_SETTINGS['free_delivery_threshold'])
            settings.is_accepting_orders = SAMPLE_SETTINGS['is_accepting_orders']
            settings.save()

        for weekday in range(7):
            defaults = {'is_closed': False, 'opens_at': '17:00', 'closes_at': '23:00'}
            if options['force']:
                OpeningHours.objects.update_or_create(weekday=weekday, defaults=defaults)
            else:
                OpeningHours.objects.get_or_create(weekday=weekday, defaults=defaults)
        self.stdout.write(self.style.SUCCESS('SAMPLE opening hours are set for every weekday: 17:00 to 23:00.'))
