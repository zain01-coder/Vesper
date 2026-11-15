from decimal import Decimal
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Address
from core.models import RestaurantSettings
from menu.models import Category, MenuItem

from . import status as flow
from .models import Order, OrderStatusEvent
from .status import OrderStatus as S
from .status import OrderType

User = get_user_model()

PASSWORD = 'vesper-Test-pass-91'

# Test fixture values, chosen to make the arithmetic easy to check by hand.
TAX_RATE = Decimal('0.10')
DELIVERY_FEE = Decimal('200.00')
FREE_DELIVERY_FROM = Decimal('3000.00')


class OrdersTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User.objects.create_user('customer', 'c@example.com', PASSWORD)
        cls.other = User.objects.create_user('other', 'o@example.com', PASSWORD)
        cls.kitchen = User.objects.create_user(
            'kitchen', 'k@example.com', PASSWORD, role='kitchen'
        )
        cls.manager = User.objects.create_user(
            'manager', 'm@example.com', PASSWORD, role='manager'
        )
        cls.admin = User.objects.create_user('admin', 'a@example.com', PASSWORD, role='admin')

        settings = RestaurantSettings.load()
        settings.tax_rate = TAX_RATE
        settings.delivery_fee = DELIVERY_FEE
        settings.free_delivery_threshold = FREE_DELIVERY_FROM
        settings.is_accepting_orders = True
        settings.save()

        grill = Category.objects.create(name='Grill', slug='grill')
        cls.kebab = MenuItem.objects.create(
            category=grill, name='Seekh Kebab Platter', price=Decimal('1000.00')
        )
        cls.fries = MenuItem.objects.create(
            category=grill, name='Masala Fries', price=Decimal('450.00')
        )
        cls.sold_out = MenuItem.objects.create(
            category=grill, name='Malai Boti', price=Decimal('1350.00'), is_available=False
        )
        cls.address = Address.objects.create(
            user=cls.customer,
            label='Home',
            line1='12-B Main Boulevard',
            area='Gulberg III',
            phone='0300 1234567',
            is_default=True,
        )
        cls.other_address = Address.objects.create(
            user=cls.other, label='Home', line1='1 Mall Road', area='Cantt', phone='03001112223'
        )

    def setUp(self):
        self.client.force_authenticate(self.customer)

    def payload(self, **overrides):
        data = {
            'items': [
                {'menu_item': self.kebab.id, 'quantity': 2, 'note': 'Extra raita'},
                {'menu_item': self.fries.id, 'quantity': 1},
            ],
            'order_type': 'delivery',
            'address': self.address.id,
            'payment_method': 'cash_on_delivery',
            'notes': 'Ring the bell twice.',
        }
        data.update(overrides)
        return data

    def place(self, user=None, key=None, **overrides):
        if user:
            self.client.force_authenticate(user)
        headers = {'Idempotency-Key': key} if key else {}
        return self.client.post(
            reverse('orders:list'), self.payload(**overrides), format='json', headers=headers
        )

    def quote(self, **overrides):
        data = self.payload(**overrides)
        data.pop('payment_method')
        data.pop('notes')
        return self.client.post(reverse('orders:quote'), data, format='json')

    def make_order(self, order_type='delivery', status_=S.PLACED, user=None):
        """An order created directly in the database at a given status."""
        return Order.objects.create(
            user=user or self.customer,
            order_type=order_type,
            status=status_,
            subtotal=Decimal('1000.00'),
            delivery_fee=Decimal('0.00'),
            tax_rate=TAX_RATE,
            tax=Decimal('100.00'),
            total=Decimal('1100.00'),
        )

    def set_status(self, order, to_status, user):
        self.client.force_authenticate(user)
        return self.client.post(
            reverse('orders:status', args=[order.id]), {'status': to_status}, format='json'
        )


class QuoteTests(OrdersTestCase):
    def test_quote_computes_totals_from_menu_and_settings(self):
        response = self.quote()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # 2 x 1000 + 1 x 450 = 2450; tax 10% = 245; delivery 200 (below the 3000 threshold)
        self.assertEqual(response.data['subtotal'], '2450.00')
        self.assertEqual(response.data['delivery_fee'], '200.00')
        self.assertEqual(response.data['tax'], '245.00')
        self.assertEqual(response.data['total'], '2895.00')
        self.assertEqual(response.data['free_delivery_shortfall'], '550.00')
        self.assertEqual(response.data['free_delivery_progress'], '0.82')  # 2450 / 3000
        self.assertTrue(response.data['can_order'])

    def test_quote_is_public(self):
        self.client.force_authenticate(None)
        response = self.quote(address=None)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['subtotal'], '2450.00')

    def test_free_delivery_threshold(self):
        # 3 x 1000 = 3000, exactly at the threshold: delivery is free.
        at_threshold = self.quote(items=[{'menu_item': self.kebab.id, 'quantity': 3}])
        self.assertEqual(at_threshold.data['delivery_fee'], '0.00')
        self.assertEqual(at_threshold.data['free_delivery_shortfall'], '0.00')
        self.assertEqual(at_threshold.data['free_delivery_progress'], '1.00')
        self.assertEqual(at_threshold.data['total'], '3300.00')

        # 2 x 1000 + 2 x 450 = 2900, just below: the fee applies and 100 is missing.
        below = self.quote(
            items=[
                {'menu_item': self.kebab.id, 'quantity': 2},
                {'menu_item': self.fries.id, 'quantity': 2},
            ]
        )
        self.assertEqual(below.data['delivery_fee'], '200.00')
        self.assertEqual(below.data['free_delivery_shortfall'], '100.00')

    def test_takeaway_and_dine_in_have_no_delivery_fee(self):
        for order_type in ('takeaway', 'dine_in'):
            with self.subTest(order_type=order_type):
                response = self.quote(order_type=order_type, address=None)
                self.assertEqual(response.data['delivery_fee'], '0.00')
                self.assertIsNone(response.data['free_delivery_shortfall'])
                self.assertIsNone(response.data['free_delivery_progress'])
                self.assertEqual(response.data['total'], '2695.00')

    def test_quote_flags_unavailable_and_missing_items_without_charging_for_them(self):
        response = self.quote(
            items=[
                {'menu_item': self.kebab.id, 'quantity': 1},
                {'menu_item': self.sold_out.id, 'quantity': 1},
                {'menu_item': 999999, 'quantity': 1},
            ]
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['subtotal'], '1000.00')
        self.assertEqual(response.data['unavailable_items'], [self.sold_out.id])
        self.assertEqual(response.data['missing_items'], [999999])
        self.assertFalse(response.data['can_order'])

    def test_quote_rejects_another_users_address(self):
        response = self.quote(address=self.other_address.id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('address', response.data['error']['fields'])


class PlaceOrderTests(OrdersTestCase):
    def test_order_totals_match_the_quote(self):
        quote = self.quote().data
        response = self.place()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        for field in ('subtotal', 'delivery_fee', 'tax', 'total'):
            with self.subTest(field=field):
                self.assertEqual(response.data[field], quote[field])
        self.assertEqual(response.data['status'], 'placed')
        self.assertEqual(response.data['payment_method'], 'cash_on_delivery')
        self.assertEqual(response.data['payment_status'], 'unpaid')
        self.assertEqual(response.data['address']['line1'], '12-B Main Boulevard')
        self.assertEqual(response.data['items'][0]['note'], 'Extra raita')
        self.assertEqual(
            [(e['from_status'], e['to_status']) for e in response.data['events']],
            [('', 'placed')],
        )

    def test_client_sent_prices_are_ignored(self):
        response = self.place(
            items=[
                {
                    'menu_item': self.kebab.id,
                    'quantity': 2,
                    'unit_price': '1.00',
                    'price': '1.00',
                    'line_total': '2.00',
                }
            ],
            subtotal='2.00',
            delivery_fee='0.00',
            tax='0.00',
            total='2.00',
            status='completed',
            payment_status='paid',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=response.data['id'])
        self.assertEqual(order.items.get().unit_price, Decimal('1000.00'))
        self.assertEqual(order.subtotal, Decimal('2000.00'))
        self.assertEqual(order.delivery_fee, DELIVERY_FEE)
        self.assertEqual(order.tax, Decimal('200.00'))
        self.assertEqual(order.total, Decimal('2400.00'))
        self.assertEqual(order.status, 'placed')
        self.assertEqual(order.payment_status, 'unpaid')

    def test_snapshots_do_not_change_after_menu_and_settings_edits(self):
        order_id = self.place().data['id']

        MenuItem.objects.filter(pk=self.kebab.pk).update(
            price=Decimal('9999.00'), name='Renamed Platter'
        )
        RestaurantSettings.objects.update(tax_rate=Decimal('0.50'), delivery_fee=Decimal('999'))
        Address.objects.filter(pk=self.address.pk).update(line1='Somewhere else')

        response = self.client.get(reverse('orders:detail', args=[order_id]))
        line = response.data['items'][0]
        self.assertEqual(line['name'], 'Seekh Kebab Platter')
        self.assertEqual(line['unit_price'], '1000.00')
        self.assertEqual(line['line_total'], '2000.00')
        self.assertEqual(response.data['tax_rate'], '0.1000')
        self.assertEqual(response.data['total'], '2895.00')
        self.assertEqual(response.data['address']['line1'], '12-B Main Boulevard')

    def test_order_survives_menu_item_deletion(self):
        order_id = self.place().data['id']
        self.fries.delete()
        response = self.client.get(reverse('orders:detail', args=[order_id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['items'][1]['name'], 'Masala Fries')
        self.assertIsNone(response.data['items'][1]['menu_item'])

    def test_unavailable_items_are_rejected(self):
        response = self.place(items=[{'menu_item': self.sold_out.id, 'quantity': 1}])
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('items', response.data['error']['fields'])
        self.assertFalse(Order.objects.exists())

    def test_deleted_items_are_rejected(self):
        response = self.place(items=[{'menu_item': 999999, 'quantity': 1}])
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Order.objects.exists())

    def test_quantities_outside_1_to_20_are_rejected(self):
        for quantity in (0, -1, 21):
            with self.subTest(quantity=quantity):
                response = self.place(items=[{'menu_item': self.kebab.id, 'quantity': quantity}])
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            self.place(items=[{'menu_item': self.kebab.id, 'quantity': 20}]).status_code,
            status.HTTP_201_CREATED,
        )

    def test_empty_and_duplicate_item_lists_are_rejected(self):
        self.assertEqual(self.place(items=[]).status_code, status.HTTP_400_BAD_REQUEST)
        duplicate = [{'menu_item': self.kebab.id, 'quantity': 1}] * 2
        self.assertEqual(self.place(items=duplicate).status_code, status.HTTP_400_BAD_REQUEST)

    def test_closed_restaurant_rejects_orders(self):
        RestaurantSettings.objects.update(is_accepting_orders=False)
        response = self.place()
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(response.data['error']['code'], 'not_accepting_orders')
        self.assertFalse(Order.objects.exists())
        self.assertFalse(self.quote().data['can_order'])

    def test_delivery_needs_the_users_own_address(self):
        missing = self.place(address=None)
        self.assertEqual(missing.status_code, status.HTTP_400_BAD_REQUEST)
        someone_elses = self.place(address=self.other_address.id)
        self.assertEqual(someone_elses.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Order.objects.exists())

    def test_takeaway_needs_no_address_and_stores_none(self):
        response = self.place(order_type='takeaway', address=None)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data['address'])
        self.assertEqual(response.data['delivery_fee'], '0.00')

    def test_only_cash_on_delivery_is_accepted(self):
        response = self.place(payment_method='card')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_idempotency_key_returns_the_same_order(self):
        first = self.place(key='checkout-abc-123')
        second = self.place(key='checkout-abc-123')
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertEqual(first.data['id'], second.data['id'])
        self.assertEqual(Order.objects.count(), 1)

        # The key belongs to the user: someone else reusing it gets their own order.
        self.other_address.user = self.other
        third = self.place(user=self.other, key='checkout-abc-123', address=self.other_address.id)
        self.assertEqual(third.status_code, status.HTTP_201_CREATED)
        self.assertNotEqual(third.data['id'], first.data['id'])

        # No key: every submit is a new order.
        self.place(user=self.customer)
        self.place(user=self.customer)
        self.assertEqual(Order.objects.filter(user=self.customer).count(), 3)

    def test_placing_an_order_requires_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.place().status_code, status.HTTP_401_UNAUTHORIZED)

    def test_browser_preflight_allows_the_idempotency_header(self):
        # The React app runs on another origin, so the browser asks first.
        response = self.client.options(
            reverse('orders:list'),
            headers={
                'Origin': 'http://localhost:5173',
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'authorization,content-type,idempotency-key',
            },
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('idempotency-key', response.headers['Access-Control-Allow-Headers'])


class OrderReadTests(OrdersTestCase):
    def test_user_cannot_read_another_users_order(self):
        order_id = self.place().data['id']
        self.client.force_authenticate(self.other)
        response = self.client.get(reverse('orders:detail', args=[order_id]))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        cancel = self.client.post(reverse('orders:cancel', args=[order_id]))
        self.assertEqual(cancel.status_code, status.HTTP_404_NOT_FOUND)

    def test_managers_and_admins_can_read_any_order_but_kitchen_cannot(self):
        order_id = self.place().data['id']
        for user, expected in (
            (self.manager, status.HTTP_200_OK),
            (self.admin, status.HTTP_200_OK),
            (self.kitchen, status.HTTP_404_NOT_FOUND),
        ):
            with self.subTest(role=user.role):
                self.client.force_authenticate(user)
                response = self.client.get(reverse('orders:detail', args=[order_id]))
                self.assertEqual(response.status_code, expected)

    def test_list_is_paginated_and_only_the_users_own(self):
        self.place()
        self.place(order_type='takeaway', address=None)
        self.make_order(user=self.other)
        response = self.client.get(reverse('orders:list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)
        self.assertIn('next', response.data)
        newest = response.data['results'][0]
        self.assertEqual(newest['order_type'], 'takeaway')
        self.assertEqual(newest['item_count'], 2)
        self.assertNotIn('items', newest)

        # Staff see their own orders here too, not everyone's.
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(reverse('orders:list')).data['count'], 0)


class StatusFlowTests(OrdersTestCase):
    def test_full_delivery_flow_records_every_change(self):
        order = self.make_order('delivery')
        for to_status in (S.CONFIRMED, S.PREPARING, S.READY, S.OUT_FOR_DELIVERY, S.DELIVERED):
            response = self.set_status(order, to_status, self.manager)
            self.assertEqual(response.status_code, status.HTTP_200_OK, to_status)
            self.assertNotIn('total', response.data)
        order.refresh_from_db()
        self.assertEqual(order.status, S.DELIVERED)
        events = list(order.events.values_list('from_status', 'to_status', 'changed_by'))
        self.assertEqual(len(events), 5)
        self.assertEqual(events[0], (S.PLACED, S.CONFIRMED, self.manager.id))
        self.assertEqual(events[-1], (S.OUT_FOR_DELIVERY, S.DELIVERED, self.manager.id))

    def test_takeaway_and_dine_in_end_at_completed(self):
        for order_type in ('takeaway', 'dine_in'):
            with self.subTest(order_type=order_type):
                order = self.make_order(order_type, S.READY)
                self.assertEqual(
                    self.set_status(order, S.OUT_FOR_DELIVERY, self.manager).status_code,
                    status.HTTP_409_CONFLICT,
                )
                self.assertEqual(
                    self.set_status(order, S.COMPLETED, self.manager).status_code,
                    status.HTTP_200_OK,
                )

    def test_illegal_transitions_are_rejected(self):
        cases = [
            ('delivery', S.PLACED, S.PREPARING),  # skipping a step
            ('delivery', S.PLACED, S.READY),
            ('delivery', S.CONFIRMED, S.PLACED),  # going backwards
            ('delivery', S.READY, S.COMPLETED),  # delivery orders end at delivered
            ('delivery', S.READY, S.DELIVERED),  # must go out for delivery first
            ('takeaway', S.READY, S.DELIVERED),
            ('delivery', S.DELIVERED, S.CANCELLED),  # terminal states are final
            ('takeaway', S.COMPLETED, S.PREPARING),
            ('delivery', S.CANCELLED, S.CONFIRMED),
            ('delivery', S.PREPARING, S.PREPARING),  # no change
        ]
        for order_type, from_status, to_status in cases:
            with self.subTest(order_type=order_type, move=f'{from_status}->{to_status}'):
                order = self.make_order(order_type, from_status)
                response = self.set_status(order, to_status, self.admin)
                self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
                self.assertEqual(response.data['error']['code'], 'illegal_transition')
                order.refresh_from_db()
                self.assertEqual(order.status, from_status)
        self.assertFalse(OrderStatusEvent.objects.exists())

    def test_unknown_status_is_a_validation_error(self):
        order = self.make_order()
        response = self.set_status(order, 'teleported', self.admin)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_kitchen_can_only_do_its_two_transitions(self):
        allowed = {(S.CONFIRMED, S.PREPARING), (S.PREPARING, S.READY)}
        for from_status in (S.PLACED, S.CONFIRMED, S.PREPARING, S.READY, S.OUT_FOR_DELIVERY):
            for to_status in flow.legal_transitions(from_status, OrderType.DELIVERY):
                with self.subTest(move=f'{from_status}->{to_status}'):
                    order = self.make_order('delivery', from_status)
                    response = self.set_status(order, to_status, self.kitchen)
                    expected = (
                        status.HTTP_200_OK
                        if (from_status, to_status) in allowed
                        else status.HTTP_403_FORBIDDEN
                    )
                    self.assertEqual(response.status_code, expected)

    def test_manager_and_admin_can_do_every_legal_transition(self):
        for user in (self.manager, self.admin):
            for order_type in OrderType.values:
                for from_status in (S.PLACED, S.CONFIRMED, S.PREPARING, S.READY, S.OUT_FOR_DELIVERY):
                    for to_status in flow.legal_transitions(from_status, order_type):
                        with self.subTest(
                            role=user.role, type=order_type, move=f'{from_status}->{to_status}'
                        ):
                            order = self.make_order(order_type, from_status)
                            response = self.set_status(order, to_status, user)
                            self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_customer_cannot_use_the_staff_status_endpoint(self):
        order = self.make_order()
        for to_status in (S.CONFIRMED, S.CANCELLED):
            with self.subTest(to_status=to_status):
                response = self.set_status(order, to_status, self.customer)
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        order.refresh_from_db()
        self.assertEqual(order.status, S.PLACED)

    def test_customer_can_cancel_only_while_placed(self):
        order = self.make_order()
        detail = self.client.get(reverse('orders:detail', args=[order.id]))
        self.assertTrue(detail.data['can_cancel'])

        response = self.client.post(reverse('orders:cancel', args=[order.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'cancelled')
        self.assertFalse(response.data['can_cancel'])
        self.assertFalse(response.data['is_active'])
        event = order.events.get()
        self.assertEqual((event.from_status, event.to_status), (S.PLACED, S.CANCELLED))
        self.assertEqual(event.changed_by, self.customer)

        for from_status in (S.CONFIRMED, S.PREPARING, S.READY, S.OUT_FOR_DELIVERY):
            with self.subTest(from_status=from_status):
                later = self.make_order('delivery', from_status)
                self.client.force_authenticate(self.customer)
                detail = self.client.get(reverse('orders:detail', args=[later.id]))
                self.assertFalse(detail.data['can_cancel'])
                response = self.client.post(reverse('orders:cancel', args=[later.id]))
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
                later.refresh_from_db()
                self.assertEqual(later.status, from_status)

    def test_cancelling_twice_is_rejected(self):
        order = self.make_order()
        self.client.post(reverse('orders:cancel', args=[order.id]))
        again = self.client.post(reverse('orders:cancel', args=[order.id]))
        self.assertEqual(again.status_code, status.HTTP_409_CONFLICT)

    def test_status_endpoint_returns_404_for_a_missing_order(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            reverse('orders:status', args=[999999]), {'status': 'confirmed'}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

class TimelineTests(OrdersTestCase):
    def timeline(self, order):
        self.client.force_authenticate(self.customer)
        response = self.client.get(reverse('orders:detail', args=[order.id]))
        return [(step['status'], step['state']) for step in response.data['timeline']]

    def test_new_delivery_order_shows_the_whole_delivery_path(self):
        order_id = self.place().data['id']
        response = self.client.get(reverse('orders:detail', args=[order_id]))
        steps = response.data['timeline']
        self.assertEqual(
            [(step['status'], step['state']) for step in steps],
            [
                ('placed', 'current'),
                ('confirmed', 'upcoming'),
                ('preparing', 'upcoming'),
                ('ready', 'upcoming'),
                ('out_for_delivery', 'upcoming'),
                ('delivered', 'upcoming'),
            ],
        )
        self.assertEqual(steps[0]['label'], 'Placed')
        self.assertIsNotNone(steps[0]['at'])
        self.assertIsNone(steps[1]['at'])

    def test_takeaway_path_ends_at_completed_and_tracks_progress(self):
        order_id = self.place(order_type='takeaway', address=None).data['id']
        order = Order.objects.get(pk=order_id)
        self.set_status(order, S.CONFIRMED, self.manager)
        self.set_status(order, S.PREPARING, self.kitchen)
        self.assertEqual(
            self.timeline(order),
            [
                ('placed', 'done'),
                ('confirmed', 'done'),
                ('preparing', 'current'),
                ('ready', 'upcoming'),
                ('completed', 'upcoming'),
            ],
        )

    def test_cancelled_order_shows_only_what_happened(self):
        order_id = self.place().data['id']
        order = Order.objects.get(pk=order_id)
        self.set_status(order, S.CONFIRMED, self.manager)
        self.set_status(order, S.CANCELLED, self.manager)
        self.assertEqual(
            self.timeline(order),
            [('placed', 'done'), ('confirmed', 'done'), ('cancelled', 'current')],
        )

    def test_expected_path_per_order_type(self):
        self.assertEqual(flow.expected_path(OrderType.DELIVERY)[-2:], (S.OUT_FOR_DELIVERY, S.DELIVERED))
        self.assertEqual(flow.expected_path(OrderType.DINE_IN)[-2:], (S.READY, S.COMPLETED))
        self.assertIsNone(flow.next_status(S.DELIVERED, OrderType.DELIVERY))
        self.assertIsNone(flow.next_status(S.CANCELLED, OrderType.TAKEAWAY))


class AdvanceOrderCommandTests(OrdersTestCase):
    """The development-only command. The test runner itself runs with DEBUG off."""

    def run_command(self, *args):
        out = StringIO()
        call_command('advance_order', *args, stdout=out)
        return out.getvalue()

    def test_refuses_to_run_when_debug_is_off(self):
        order = self.make_order()
        with self.assertRaisesMessage(CommandError, 'only runs when DEBUG is true'):
            self.run_command(str(order.id))
        with self.assertRaisesMessage(CommandError, 'only runs when DEBUG is true'):
            self.run_command(str(order.id), '--all')
        order.refresh_from_db()
        self.assertEqual(order.status, S.PLACED)
        self.assertFalse(OrderStatusEvent.objects.filter(order=order).exists())

    @override_settings(DEBUG=True)
    def test_advances_one_legal_step_and_records_the_event(self):
        order = self.make_order()
        self.assertIn('Confirmed', self.run_command(str(order.id)))
        order.refresh_from_db()
        self.assertEqual(order.status, S.CONFIRMED)
        event = OrderStatusEvent.objects.get(order=order)
        self.assertEqual((event.from_status, event.to_status), (S.PLACED, S.CONFIRMED))
        self.assertIsNone(event.changed_by)

    @override_settings(DEBUG=True)
    def test_all_walks_the_path_for_the_order_type(self):
        delivery = self.make_order()
        self.run_command(str(delivery.id), '--all')
        delivery.refresh_from_db()
        self.assertEqual(delivery.status, S.DELIVERED)
        self.assertEqual(OrderStatusEvent.objects.filter(order=delivery).count(), 5)

        takeaway = self.make_order(order_type='takeaway')
        self.run_command(str(takeaway.id), '--all')
        takeaway.refresh_from_db()
        self.assertEqual(takeaway.status, S.COMPLETED)

    @override_settings(DEBUG=True)
    def test_rejects_illegal_and_finished_transitions(self):
        order = self.make_order()
        with self.assertRaisesMessage(CommandError, 'cannot become'):
            self.run_command(str(order.id), '--to', 'ready')
        takeaway = self.make_order(order_type='takeaway', status_=S.READY)
        with self.assertRaisesMessage(CommandError, 'cannot become'):
            self.run_command(str(takeaway.id), '--to', 'out_for_delivery')
        done = self.make_order(status_=S.DELIVERED)
        with self.assertRaisesMessage(CommandError, 'final'):
            self.run_command(str(done.id))
        with self.assertRaisesMessage(CommandError, 'no order'):
            self.run_command('999999')

    @override_settings(DEBUG=True)
    def test_can_cancel_with_to(self):
        order = self.make_order(status_=S.PREPARING)
        self.run_command(str(order.id), '--to', 'cancelled')
        order.refresh_from_db()
        self.assertEqual(order.status, S.CANCELLED)
