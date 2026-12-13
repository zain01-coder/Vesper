"""Shared sales and Karachi calendar definitions for dashboards and reports."""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from .models import Order
from .status import OrderStatus

KARACHI = ZoneInfo('Asia/Karachi')


def sales_orders(start_at=None, end_at=None):
    """Sales are stored order totals for every order except cancelled orders."""
    qs = Order.objects.exclude(status=OrderStatus.CANCELLED)
    if start_at is not None:
        qs = qs.filter(created_at__gte=start_at)
    if end_at is not None:
        qs = qs.filter(created_at__lt=end_at)
    return qs


def karachi_day_window(day=None):
    """Return (local date, aware start, aware exclusive end) for a Karachi day."""
    day = day or timezone.localdate()
    start = datetime.combine(day, time.min, KARACHI)
    return day, start, start + timedelta(days=1)
