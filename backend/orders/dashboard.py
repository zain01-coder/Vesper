from datetime import timedelta
from decimal import Decimal

from django.db.models import Avg, Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsManagerOrAdmin
from core.models import RestaurantSettings
from .analytics import KARACHI, karachi_day_window, sales_orders
from .models import Order, OrderItem
from .status import OrderStatus


class DashboardView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def get(self, request):
        today, start, end = karachi_day_window()
        week_start = start - timedelta(days=6)
        sales_today = sales_orders(start, end)
        totals = sales_today.aggregate(sales=Sum('total'), count=Count('id'), average=Avg('total'))
        active = [OrderStatus.PLACED, OrderStatus.CONFIRMED, OrderStatus.PREPARING,
                  OrderStatus.READY, OrderStatus.OUT_FOR_DELIVERY]
        active_orders = Order.objects.filter(status__in=active)
        late_before = timezone.now() - timedelta(minutes=RestaurantSettings.load().target_prep_minutes)
        status_counts = {row['status']: row['count'] for row in active_orders.values('status').annotate(count=Count('id'))}
        by_status = [{'status': value, 'count': status_counts.get(value, 0)} for value in active]
        late_count = active_orders.filter(created_at__lt=late_before).count()
        daily_rows = sales_orders(week_start, end).annotate(day=TruncDate('created_at', tzinfo=KARACHI)).values('day').annotate(sales=Sum('total'), count=Count('id')).order_by('day')
        daily_map = {row['day']: row for row in daily_rows}
        days = []
        for offset in range(7):
            day = (today - timedelta(days=6 - offset))
            row = daily_map.get(day)
            days.append({'date': day.isoformat(), 'sales': format(row['sales'] if row else Decimal('0.00'), '.2f'), 'orders': row['count'] if row else 0})
        last_week = sales_orders(start - timedelta(days=7), start - timedelta(days=6)).aggregate(sales=Sum('total'), count=Count('id'))
        top = list(OrderItem.objects.filter(order__created_at__gte=start, order__created_at__lt=end)
                   .exclude(order__status=OrderStatus.CANCELLED).values('name').annotate(quantity=Sum('quantity'))
                   .order_by('-quantity', 'name')[:5])
        return Response({
            'today': today.isoformat(), 'today_sales': format(totals['sales'] or Decimal('0.00'), '.2f'),
            'today_orders': totals['count'], 'average_order_value': format(totals['average'] or Decimal('0.00'), '.2f'),
            'orders_by_status': by_status, 'late_active_orders': late_count,
            'top_items': top, 'last_7_days': days,
            'same_weekday_last_week': {'sales': format(last_week['sales'] or Decimal('0.00'), '.2f'), 'orders': last_week['count']},
        })
