from datetime import datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from zoneinfo import ZoneInfo

from django.db.models import Count, Q
from django.http import Http404
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from accounts.permissions import HasRole, IsManagerOrAdmin

from . import services
from .models import Order
from .serializers import (
    OrderCreateSerializer,
    CancelOrderSerializer,
    KitchenOrderSerializer,
    AdminOrderSerializer,
    OrderListSerializer,
    OrderSerializer,
    QuoteInputSerializer,
    QuoteSerializer,
    StatusChangeSerializer,
)
from .status import OrderStatus

IDEMPOTENCY_HEADER = 'Idempotency-Key'
MAX_IDEMPOTENCY_KEY_LENGTH = 80

# Roles that may read any order in full. The kitchen is not one of them: its
# own endpoints (later) return no prices and no customer details.
FULL_ACCESS_ROLES = (Role.MANAGER, Role.ADMIN)


class IsOrderStaff(HasRole):
    """Roles that may change an order's status. What each may do is in orders.status."""

    allowed_roles = (Role.KITCHEN, Role.MANAGER, Role.ADMIN)


def visible_orders(user):
    """Orders this user may read: all of them for managers and admins, otherwise their own."""
    orders = Order.objects.prefetch_related('items', 'events')
    if user.role in FULL_ACCESS_ROLES:
        return orders
    return orders.filter(user=user)


def get_visible_order(user, pk):
    """Someone else's order looks exactly like one that does not exist: 404."""
    order = visible_orders(user).filter(pk=pk).first()
    if order is None:
        raise Http404
    return order


class QuoteView(APIView):
    """
    Price a basket. Public, so the cart works before login. This is the only
    source of totals for the UI.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = QuoteInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data.get('address'):
            if not request.user.is_authenticated:
                raise ValidationError({'address': ['Log in to use a saved address.']})
            services.get_user_address(request.user, data['address'])
        quote = services.build_quote(data['items'], data['order_type'])
        return Response(QuoteSerializer(quote).data)


class OrderListCreateView(generics.ListAPIView):
    """GET: the signed-in user's own orders, newest first. POST: place an order."""

    permission_classes = [IsAuthenticated]
    serializer_class = OrderListSerializer

    def get_queryset(self):
        # Counting items groups the query, which drops the model's default ordering.
        return (
            Order.objects.filter(user=self.request.user)
            .annotate(item_count=Count('items'))
            .order_by('-created_at', '-id')
        )

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        key = request.headers.get(IDEMPOTENCY_HEADER, '').strip()
        if len(key) > MAX_IDEMPOTENCY_KEY_LENGTH:
            raise ValidationError(
                {'idempotency_key': [f'{IDEMPOTENCY_HEADER} is too long.']}
            )

        order, created = services.place_order(request.user, serializer.validated_data, key)
        order = get_visible_order(request.user, order.pk)
        return Response(
            OrderSerializer(order, context={'request': request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        order = get_visible_order(request.user, pk)
        return Response(OrderSerializer(order, context={'request': request}).data)


class OrderStatusView(APIView):
    """Staff move an order along the flow. Returns only the new status, never prices."""

    permission_classes = [IsOrderStaff]

    def post(self, request, pk):
        serializer = StatusChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data['status'] == OrderStatus.CANCELLED and request.user.role in (Role.MANAGER, Role.ADMIN) and not serializer.validated_data.get('reason', '').strip():
            raise ValidationError({'reason': ['A cancellation reason is required.']})
        if not Order.objects.filter(pk=pk).exists():
            raise Http404
        order = services.change_status(
            pk, serializer.validated_data['status'], request.user,
            serializer.validated_data.get('reason', ''),
            serializer.validated_data.get('from_status'),
        )
        return Response(
            {'id': order.id, 'status': order.status, 'status_label': order.get_status_display()}
        )


class KitchenOrderListView(generics.ListAPIView):
    permission_classes = [IsOrderStaff]
    serializer_class = KitchenOrderSerializer

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        response.data['target_prep_minutes'] = self.restaurant_settings.target_prep_minutes
        return response

    def get_queryset(self):
        from core.models import RestaurantSettings
        from .status import OrderStatus
        self.restaurant_settings = RestaurantSettings.load()
        active = [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY]
        if not self.restaurant_settings.auto_confirm_orders:
            active.append(OrderStatus.PLACED)
        return Order.objects.filter(status__in=active).prefetch_related('items').order_by('created_at', 'id')

    def get_serializer_context(self):
        context = super().get_serializer_context()
        settings = getattr(self, 'restaurant_settings', None)
        if settings is None:
            from core.models import RestaurantSettings
            settings = RestaurantSettings.load()
        context['target_prep_minutes'] = settings.target_prep_minutes
        return context


class AdminOrderListView(generics.ListAPIView):
    permission_classes = [IsManagerOrAdmin]
    serializer_class = OrderListSerializer
    allowed_roles = (Role.MANAGER, Role.ADMIN)
    def get_queryset(self):
        from django.utils import timezone
        qs = Order.objects.select_related('user').prefetch_related('items').annotate(item_count=Count('items'))
        p = self.request.query_params
        allowed = {
            'status': set(OrderStatus.values),
            'order_type': {'delivery', 'takeaway', 'dine_in'},
            'payment_method': {'cash_on_delivery'},
        }
        for key in ('status', 'order_type', 'payment_method'):
            if p.get(key):
                if p[key] not in allowed[key]: raise ValidationError({key: ['Choose a valid filter value.']})
                qs = qs.filter(**{key: p[key]})
        zone = ZoneInfo('Asia/Karachi')
        if p.get('date_from'):
            try: qs = qs.filter(created_at__gte=timezone.make_aware(datetime.combine(datetime.strptime(p['date_from'], '%Y-%m-%d').date(), time.min), zone))
            except ValueError: raise ValidationError({'date_from': ['Use YYYY-MM-DD.']})
        if p.get('date_to'):
            try:
                end = datetime.combine(datetime.strptime(p['date_to'], '%Y-%m-%d').date() + timedelta(days=1), time.min)
                qs = qs.filter(created_at__lt=timezone.make_aware(end, zone))
            except ValueError: raise ValidationError({'date_to': ['Use YYYY-MM-DD.']})
        for key, op in (('min_total', 'gte'), ('max_total', 'lte')):
            if p.get(key):
                try: amount = Decimal(p[key])
                except InvalidOperation: raise ValidationError({key: ['Enter a valid amount.']})
                if amount < 0: raise ValidationError({key: ['Amount cannot be negative.']})
                qs = qs.filter(**{f'total__{op}': amount})
        if p.get('min_total') and p.get('max_total') and Decimal(p['min_total']) > Decimal(p['max_total']):
            raise ValidationError({'max_total': ['Must be greater than or equal to min_total.']})
        if p.get('search'):
            term = p['search'].strip()
            qs = qs.filter(Q(id__icontains=term) | Q(user__username__icontains=term) | Q(user__first_name__icontains=term) | Q(user__last_name__icontains=term) | Q(address_phone__icontains=term))
        ordering = p.get('ordering', '-created_at')
        if ordering.lstrip('-') in {'created_at', 'total', 'status', 'id'}: qs = qs.order_by(ordering)
        return qs


class AdminOrderDetailView(APIView):
    permission_classes = [IsManagerOrAdmin]
    allowed_roles = (Role.MANAGER, Role.ADMIN)
    def get(self, request, pk):
        order = Order.objects.select_related('user').prefetch_related('items', 'events__changed_by').filter(pk=pk).first()
        if order is None: raise Http404
        return Response(AdminOrderSerializer(order).data)


class OrderCancelView(APIView):
    """The owner cancels their own order, while the flow still allows it."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not Order.objects.filter(pk=pk, user=request.user).exists():
            raise Http404
        current_order = Order.objects.filter(pk=pk, user=request.user).first()
        if current_order is None:
            raise Http404
        if current_order.status == OrderStatus.CANCELLED:
            order = get_visible_order(request.user, pk)
            return Response(OrderSerializer(order, context={'request': request}).data)
        services.change_status(
            pk, OrderStatus.CANCELLED, request.user, serializer.validated_data['reason'],
            expected_status=current_order.status,
        )
        order = get_visible_order(request.user, pk)
        return Response(OrderSerializer(order, context={'request': request}).data)
