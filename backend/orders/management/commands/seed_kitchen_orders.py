from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from core.models import RestaurantSettings
from menu.models import Category, MenuItem
from orders.models import Order, OrderItem, OrderStatusEvent
from orders.status import OrderStatus

SAMPLE_MARKER = 'DEV SAMPLE: seed_kitchen_orders'
STATUSES = [OrderStatus.PLACED, OrderStatus.CONFIRMED, OrderStatus.PREPARING,
            OrderStatus.PREPARING, OrderStatus.PREPARING, OrderStatus.READY,
            OrderStatus.READY, OrderStatus.CONFIRMED]
PATH = [OrderStatus.PLACED, OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY]


class Command(BaseCommand):
    help = 'Create eight clearly labelled sample kitchen tickets (DEBUG only).'

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('This command only runs when DEBUG is true.')
        if Order.objects.filter(notes=SAMPLE_MARKER).exists():
            self.stdout.write('DEV SAMPLE kitchen orders already exist; left unchanged.')
            return
        dishes = list(MenuItem.objects.filter(is_available=True).order_by('id')[:5])
        if not dishes:
            category, _ = Category.objects.get_or_create(
                slug='kitchen-dev-sample',
                defaults={'name': 'Kitchen DEV SAMPLE', 'description': 'Development-only ticket data.'},
            )
            dishes = [
                MenuItem.objects.get_or_create(
                    category=category,
                    name=f'DEV SAMPLE kitchen item {index}',
                    defaults={'price': Decimal('0.00'), 'description': 'DEV SAMPLE item for kitchen ticket layout.'},
                )[0]
                for index in range(1, 6)
            ]

        User = get_user_model()
        customer, created = User.objects.get_or_create(
            username='kitchen-seed-customer',
            defaults={'email': 'kitchen-seed@example.test', 'role': 'customer'},
        )
        if created:
            customer.set_unusable_password()
            customer.save(update_fields=['password'])

        now = timezone.now()
        target = RestaurantSettings.load().target_prep_minutes
        created_ids = []
        for index, status in enumerate(STATUSES):
            chosen = [dishes[(index + offset) % len(dishes)] for offset in range(1 + index % min(4, len(dishes)))]
            late = index == 0
            age = target + 15 if late else 2 + index
            placed_at = now - timedelta(minutes=age)
            first_quantity = 1 + index % 3
            items_total = sum((item.price for item in chosen[1:]), chosen[0].price * first_quantity)
            order = Order.objects.create(
                user=customer,
                order_type='takeaway' if index % 2 else 'delivery',
                status=status,
                subtotal=items_total,
                delivery_fee=Decimal('0.00'),
                tax_rate=Decimal('0.0000'),
                tax=Decimal('0.00'),
                total=items_total,
                notes=SAMPLE_MARKER,
            )
            Order.objects.filter(pk=order.pk).update(created_at=placed_at, updated_at=now)
            OrderItem.objects.create(
                order=order,
                menu_item=chosen[0],
                name=(f'DEV SAMPLE exceptionally long ticket item name {chosen[0].name}' if index == 0 else chosen[0].name),
                unit_price=chosen[0].price,
                quantity=first_quantity,
                note=('DEV SAMPLE long kitchen note: prepare this carefully, keep the sauce separate, and check every item before packing.' if index == 0 else ''),
                line_total=chosen[0].price * first_quantity,
            )
            for item in chosen[1:]:
                OrderItem.objects.create(order=order, menu_item=item, name=item.name, unit_price=item.price,
                                         quantity=1, line_total=item.price)

            events = []
            for step_index, step in enumerate(PATH[:PATH.index(status) + 1]):
                events.append(OrderStatusEvent(
                    order=order,
                    from_status='' if step_index == 0 else PATH[step_index - 1],
                    to_status=step,
                    created_at=placed_at + timedelta(minutes=step_index),
                ))
            OrderStatusEvent.objects.bulk_create(events)
            created_ids.append(order.pk)

        self.stdout.write(self.style.SUCCESS(f'Created {len(created_ids)} DEV SAMPLE kitchen orders: {created_ids}'))
        self.stdout.write(self.style.WARNING(
            'DEPLOYMENT: delete every demo/sample account, including admin@admin.com, and remove DEV SAMPLE kitchen orders and menu items.'
        ))
