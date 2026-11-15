"""
DEVELOPMENT ONLY. Moves an order along the status flow so the tracking page
can be tested before the kitchen and admin screens exist.

    python manage.py advance_order 12                 one step forward
    python manage.py advance_order 12 --to cancelled  a specific legal status
    python manage.py advance_order 12 --all           step by step to the end

It refuses to run unless DEBUG is true. It skips the role rules (there is no
staff member at the keyboard) but not the flow: only transitions that
orders.status calls legal are applied, and each one is recorded as a status
event with no `changed_by`.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from orders import services
from orders import status as flow
from orders.models import Order
from orders.status import OrderStatus


class Command(BaseCommand):
    help = 'DEVELOPMENT ONLY: advance an order through legal status transitions.'

    def add_arguments(self, parser):
        parser.add_argument('order_id', type=int)
        target = parser.add_mutually_exclusive_group()
        target.add_argument(
            '--to',
            choices=OrderStatus.values,
            help='Move to this status. It must be a legal next step.',
        )
        target.add_argument(
            '--all', action='store_true', help='Keep stepping forward until the order is finished.'
        )

    def handle(self, *args, order_id, to=None, all=False, **options):
        if not settings.DEBUG:
            raise CommandError(
                'advance_order is a development tool and only runs when DEBUG is true.'
            )

        while True:
            order = self.step(order_id, to)
            self.stdout.write(f'Order {order.id}: {order.get_status_display()}')
            if not all or flow.next_status(order.status, order.order_type) is None:
                break

    def step(self, order_id, to):
        with transaction.atomic():
            order = Order.objects.select_for_update().filter(pk=order_id).first()
            if order is None:
                raise CommandError(f'There is no order {order_id}.')

            target = to or flow.next_status(order.status, order.order_type)
            if target is None:
                raise CommandError(
                    f'Order {order.id} is {order.get_status_display()}, which is final.'
                )
            legal = flow.legal_transitions(order.status, order.order_type)
            if target not in legal:
                options = ', '.join(legal) or 'none, it is final'
                raise CommandError(
                    f'Order {order.id} is "{order.status}" and cannot become "{target}". '
                    f'Legal next statuses: {options}.'
                )
            services.record_transition(order, target, changed_by=None)
        return order
