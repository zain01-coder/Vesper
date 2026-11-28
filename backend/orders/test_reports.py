import csv
from datetime import datetime, timedelta
from decimal import Decimal
from io import StringIO
from io import StringIO
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db.models import Sum
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Role
from menu.models import Category, MenuItem
from .models import Order, OrderItem, OrderStatusEvent
from .reports import report_window, sales_orders, sales_over_time, preparation
from .status import OrderStatus as S

TZ = ZoneInfo('Asia/Karachi')
User = get_user_model()


class ReportTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.manager = User.objects.create_user('report-manager', 'rm@example.test', 'Test-pass-1234', role=Role.MANAGER)
        cls.customer = User.objects.create_user('report-customer', 'rc@example.test', 'Test-pass-1234')

    def setUp(self):
        self.client.force_authenticate(self.manager)
        self.start = '2025-01-10'
        self.end = '2025-01-12'

    def create_order(self, created, *, status=S.COMPLETED, name='Snapshot dish', price='12.50', quantity=2, reason='', prep_minutes=None):
        order = Order.objects.create(user=self.customer, order_type='takeaway', status=status,
            payment_method='cash_on_delivery', subtotal=Decimal(price) * quantity, delivery_fee=Decimal('0'),
            tax_rate=Decimal('0'), tax=Decimal('0'), total=Decimal(price) * quantity,
            cancellation_reason=reason)
        Order.objects.filter(pk=order.pk).update(created_at=created)
        order.created_at = created
        OrderItem.objects.create(order=order, name=name, unit_price=Decimal(price), quantity=quantity,
                                 line_total=Decimal(price) * quantity)
        if prep_minutes is not None:
            first = created + timedelta(minutes=1)
            ready = first + timedelta(minutes=prep_minutes)
            for source, target, at in (('', S.CONFIRMED, first), (S.PREPARING, S.READY, ready)):
                event = OrderStatusEvent.objects.create(order=order, from_status=source, to_status=target)
                OrderStatusEvent.objects.filter(pk=event.pk).update(created_at=at)
        return order

    def dt(self, value):
        return timezone.make_aware(datetime.fromisoformat(value), TZ)

    def query(self, endpoint, **extra):
        return self.client.get(reverse(f'reports:{endpoint}'), {'start': self.start, 'end': self.end, **extra})

    def test_karachi_midnight_boundaries_and_inclusive_end(self):
        before = self.dt('2025-01-09T23:59:59.999999')
        start = self.dt('2025-01-10T00:00:00')
        end = self.dt('2025-01-12T23:59:59')
        after = self.dt('2025-01-13T00:00:00')
        for stamp in (before, start, end, after):
            self.create_order(stamp)
        response = self.query('sales', grouping='day')
        self.assertEqual([r['period'] for r in response.data['results']], ['2025-01-10', '2025-01-12'])
        self.assertEqual([r['orders'] for r in response.data['results']], [1, 1])

    def test_range_validation_inclusive_limit_and_grouping(self):
        self.assertEqual(report_window({'start': '2025-01-01', 'end': '2026-01-01'})[0].isoformat(), '2025-01-01')
        bad = self.client.get(reverse('reports:sales'), {'start': '2025-01-01', 'end': '2026-01-02'})
        self.assertEqual(bad.status_code, 400)
        bad_group = self.query('sales', grouping='year')
        self.assertEqual(bad_group.status_code, 400)

    def test_item_revenue_uses_order_snapshot_and_cancelled_orders_are_excluded(self):
        self.create_order(self.dt('2025-01-10T12:00:00'), name='Old price item', price='50.00', quantity=2)
        self.create_order(self.dt('2025-01-11T12:00:00'), status=S.CANCELLED, name='Old price item', price='50.00', quantity=10)
        result = self.query('top-items', metric='revenue').data['results']
        self.assertEqual(result, [{'name': 'Old price item', 'quantity': 2, 'revenue': '100.00'}])

    def test_cancellation_rate_reasons_and_shared_sales_inclusion_rule(self):
        self.create_order(self.dt('2025-01-10T12:00:00'), status=S.COMPLETED)
        self.create_order(self.dt('2025-01-11T12:00:00'), status=S.CANCELLED, reason='Changed mind')
        cancel = self.query('cancellations').data
        self.assertEqual(cancel['cancelled_orders'], 1)
        self.assertEqual(cancel['rate'], 0.5)
        self.assertEqual(cancel['reasons'], [{'reason': 'Changed mind', 'count': 1}])
        window = report_window({'start': self.start, 'end': self.end})
        dashboard_total = sales_orders(window[2], window[3]).aggregate(total=Sum('total'))['total']
        report_total = sum(Decimal(row['revenue']) for row in sales_over_time(window[2], window[3], 'day'))
        self.assertEqual(report_total, dashboard_total)

    def test_preparation_average_and_nearest_rank_p90(self):
        for i, minutes in enumerate(range(10, 101, 10)):
            self.create_order(self.dt(f'2025-01-10T{i:02}:00:00'), prep_minutes=minutes)
        result = preparation(*report_window({'start': self.start, 'end': self.end})[2:])
        self.assertEqual(result, {'orders': 10, 'average_minutes': 55.0, 'p90_minutes': 90.0})

    def test_permissions(self):
        user = User.objects.create_user('report-customer2', 'rc2@example.test', 'Test-pass-1234')
        for role, expected in ((user, 403),):
            self.client.force_authenticate(role)
            self.assertEqual(self.query('sales').status_code, expected)
        self.client.force_authenticate(None)
        self.assertEqual(self.query('sales').status_code, 401)

    def test_csv_streams_manager_fields_and_protects_formula_cells(self):
        order = self.create_order(self.dt('2025-01-10T12:00:00'))
        order.notes = '=HYPERLINK("https://bad")'
        order.address_phone = '+1formula'
        order.save(update_fields=['notes', 'address_phone'])
        response = self.query('orders-csv')
        self.assertEqual(response['Content-Type'], 'text/csv; charset=utf-8')
        body = b''.join(response.streaming_content).decode('utf-8')
        self.assertIn("'=HYPERLINK", body)
        self.assertIn("'+1formula", body)
        self.assertNotIn('password', body.lower())
        self.assertIn('customer_notes', body)

    def test_report_query_counts_stay_bounded(self):
        self.create_order(self.dt('2025-01-10T12:00:00'))
        with self.assertNumQueries(1):
            self.query('sales')
        with self.assertNumQueries(1):
            self.query('top-items')
        with self.assertNumQueries(2):
            self.query('breakdowns')
        with self.assertNumQueries(3):
            self.query('cancellations')
        with self.assertNumQueries(1):
            self.query('preparation')
        response = self.query('orders-csv')
        with self.assertNumQueries(2):
            b''.join(response.streaming_content)


class ReportSeedCommandTests(APITestCase):
    def test_seed_command_refuses_when_debug_is_false(self):
        with override_settings(DEBUG=False), self.assertRaisesMessage(CommandError, 'only runs when DEBUG is true'):
            call_command('seed_report_orders')

    def test_seed_command_creates_a_single_reusable_sample_set(self):
        category = Category.objects.create(name='Seed test', slug='seed-test')
        MenuItem.objects.create(category=category, name='Sample dish', price=Decimal('100.00'))
        with override_settings(DEBUG=True):
            call_command('seed_report_orders', stdout=StringIO())
            self.assertEqual(Order.objects.filter(notes='DEV SAMPLE: generated by seed_report_orders').count(), 14)
            call_command('seed_report_orders', stdout=StringIO())
        self.assertEqual(Order.objects.filter(notes='DEV SAMPLE: generated by seed_report_orders').count(), 14)
