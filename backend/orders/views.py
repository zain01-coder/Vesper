from django.db.models import Count
from django.http import Http404
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from accounts.permissions import HasRole

from . import services
from .models import Order
from .serializers import (
    OrderCreateSerializer,
    CancelOrderSerializer,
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
        if not Order.objects.filter(pk=pk).exists():
            raise Http404
        order = services.change_status(
            pk, serializer.validated_data['status'], request.user,
            serializer.validated_data.get('reason', ''),
        )
        return Response(
            {'id': order.id, 'status': order.status, 'status_label': order.get_status_display()}
        )


class OrderCancelView(APIView):
    """The owner cancels their own order, while the flow still allows it."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not Order.objects.filter(pk=pk, user=request.user).exists():
            raise Http404
        services.change_status(
            pk, OrderStatus.CANCELLED, request.user, serializer.validated_data['reason']
        )
        order = get_visible_order(request.user, pk)
        return Response(OrderSerializer(order, context={'request': request}).data)
