from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from menu.models import Category, MenuItem
from menu.sample_data import SAMPLE_CATEGORIES, SAMPLE_ITEMS


class Command(BaseCommand):
    help = 'Seed SAMPLE menu categories and items (development data, not the real menu).'

    @transaction.atomic
    def handle(self, *args, **options):
        categories = {}
        for slug, name, description, display_order in SAMPLE_CATEGORIES:
            categories[slug], _ = Category.objects.update_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': description,
                    'display_order': display_order,
                },
            )

        for slug, name, description, price, is_available, display_order, tags in SAMPLE_ITEMS:
            MenuItem.objects.update_or_create(
                category=categories[slug],
                name=name,
                defaults={
                    'description': description,
                    'price': Decimal(price),
                    'is_available': is_available,
                    'display_order': display_order,
                    'tags': tags,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded SAMPLE menu: {len(SAMPLE_CATEGORIES)} categories, '
                f'{len(SAMPLE_ITEMS)} items. Safe to run again.'
            )
        )
