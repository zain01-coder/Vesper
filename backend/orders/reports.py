"""Database backed report queries. Report dates are calendar dates in Karachi."""
import csv
import math
from datetime import datetime, time, timedelta
from decimal import Decimal
from io import StringIO
from zoneinfo import ZoneInfo

from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce, TruncDate, TruncMonth, TruncWeek
from django.http import StreamingHttpResponse
from rest_framework.exceptions import ValidationError

from .models import Order, OrderItem, OrderStatusEvent
from .status import OrderStatus

KARACHI = ZoneInfo('Asia/Karachi')
MAX_RANGE_DAYS = 366


def report_window(query_params):
    """Return the inclusive local date range and aware [start, end) instants."""
    try:
        start = datetime.strptime(query_params.get('start', ''), '%Y-%m-%d').date()
        end = datetime.strptime(query_params.get('end', ''), '%Y-%m-%d').date()
    except (TypeError, ValueError):
        raise ValidationError({'date_range': ['Provide start and end as YYYY-MM-DD dates.']})
    if end < start:
        raise ValidationError({'end': ['End date must be on or after start date.']})
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise ValidationError({'date_range': ['Date ranges cannot exceed 366 days.']})
    return start, end, datetime.combine(start, time.min, KARACHI), datetime.combine(end + timedelta(days=1), time.min, KARACHI)


def grouping(query_params):
    value = query_params.get('grouping', 'day')
    if value not in ('day', 'week', 'month'):
        raise ValidationError({'grouping': ['Choose day, week or month.']})
    return value


def orders_in_window(start_at, end_at):
    return Order.objects.filter(created_at__gte=start_at, created_at__lt=end_at)


def sales_orders(start_at, end_at):
    """Shared sales inclusion rule for report and dashboard comparisons."""
    return orders_in_window(start_at, end_at).exclude(status=OrderStatus.CANCELLED)


def _trunc(group):
    return {'day': TruncDate, 'week': TruncWeek, 'month': TruncMonth}[group]


def sales_over_time(start_at, end_at, group):
    trunc = _trunc(group)
    rows = (sales_orders(start_at, end_at).annotate(period=trunc('created_at', tzinfo=KARACHI))
            .values('period').annotate(orders=Count('id'), revenue=Sum('total')).order_by('period'))
    return [{'period': row['period'].isoformat(), 'orders': row['orders'], 'revenue': format(row['revenue'] or Decimal('0.00'), '.2f')} for row in rows]


def top_items(start_at, end_at, metric):
    if metric not in ('quantity', 'revenue'):
        raise ValidationError({'metric': ['Choose quantity or revenue.']})
    rows = (OrderItem.objects.filter(order__created_at__gte=start_at, order__created_at__lt=end_at)
            .exclude(order__status=OrderStatus.CANCELLED).values('name')
            .annotate(quantity=Sum('quantity'), revenue=Sum('line_total'))
            .order_by('-quantity' if metric == 'quantity' else '-revenue', 'name')[:10])
    return [{'name': r['name'], 'quantity': r['quantity'], 'revenue': format(r['revenue'], '.2f')} for r in rows]


def breakdowns(start_at, end_at):
    qs = sales_orders(start_at, end_at)
    def collect(field):
        return list(qs.values(field).annotate(orders=Count('id'), revenue=Sum('total')).order_by(field))
    return {key: [{'key': row[key], 'orders': row['orders'], 'revenue': format(row['revenue'] or Decimal('0.00'), '.2f')}
                  for row in collect(key)] for key in ('payment_method', 'order_type')}


def cancellations(start_at, end_at, group):
    trunc = _trunc(group)
    within = orders_in_window(start_at, end_at)
    total = within.count()
    cancelled = within.filter(status=OrderStatus.CANCELLED)
    counts = list(cancelled.annotate(period=trunc('created_at', tzinfo=KARACHI)).values('period')
                  .annotate(count=Count('id')).order_by('period'))
    reasons = list(cancelled.values('cancellation_reason').annotate(count=Count('id')).order_by('-count', 'cancellation_reason'))
    return {'total_orders': total, 'cancelled_orders': sum(r['count'] for r in counts),
            'rate': (sum(r['count'] for r in counts) / total if total else 0),
            'by_period': [{'period': r['period'].isoformat(), 'count': r['count']} for r in counts],
            'reasons': [{'reason': r['cancellation_reason'] or 'Not provided', 'count': r['count']} for r in reasons]}


def preparation(start_at, end_at):
    confirmed = OrderStatusEvent.objects.filter(order_id=OuterRef('pk'), to_status=OrderStatus.CONFIRMED).order_by('created_at').values('created_at')[:1]
    ready = OrderStatusEvent.objects.filter(order_id=OuterRef('pk'), to_status=OrderStatus.READY).order_by('created_at').values('created_at')[:1]
    qs = (orders_in_window(start_at, end_at).exclude(status=OrderStatus.CANCELLED)
          .annotate(confirmed_at=Subquery(confirmed), ready_at=Subquery(ready))
          .filter(confirmed_at__isnull=False, ready_at__isnull=False)
          .annotate(duration=ExpressionWrapper(F('ready_at') - F('confirmed_at'), output_field=DurationField()))
          .filter(duration__gte=timedelta(0)))
    stats = qs.aggregate(count=Count('id'), average=Avg('duration'))
    count = stats['count']
    percentile = None
    if count:
        rank = math.ceil(count * 0.9)
        percentile = qs.order_by('duration').values_list('duration', flat=True)[rank - 1]
    def minutes(value):
        return round(value.total_seconds() / 60, 2) if value is not None else None
    return {'orders': count, 'average_minutes': minutes(stats['average']), 'p90_minutes': minutes(percentile)}


class Echo:
    def write(self, value):
        return value


def safe_cell(value):
    value = '' if value is None else str(value)
    return "'" + value if value.startswith(('=', '+', '-', '@')) else value


def export_orders(start_at, end_at):
    fields = ('order_id', 'created_at', 'status', 'order_type', 'payment_method', 'payment_status',
              'subtotal', 'delivery_fee', 'tax', 'total', 'customer_name', 'customer_email',
              'phone', 'address', 'items', 'customer_notes', 'cancellation_reason')
    def rows():
        writer = csv.writer(Echo())
        yield writer.writerow(fields)
        orders = orders_in_window(start_at, end_at).select_related('user').prefetch_related('items').order_by('created_at', 'id')
        for order in orders.iterator(chunk_size=500):
            item_text = '; '.join(f'{item.quantity} x {item.name} @ PKR {item.unit_price}' for item in order.items.all())
            address = ', '.join(filter(None, (order.address_label, order.address_line1, order.address_area, order.address_city)))
            values = (order.pk, order.created_at.astimezone(KARACHI).isoformat(), order.get_status_display(),
                      order.get_order_type_display(), order.get_payment_method_display(), order.get_payment_status_display(),
                      order.subtotal, order.delivery_fee, order.tax, order.total, order.user.get_full_name() or order.user.username,
                      order.user.email, order.address_phone, address, item_text, order.notes, order.cancellation_reason)
            yield writer.writerow([safe_cell(value) for value in values])
    response = StreamingHttpResponse(rows(), content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = 'attachment; filename="vesper-orders.csv"'
    return response
