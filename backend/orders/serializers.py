from rest_framework import serializers

from . import services
from . import status as flow
from .models import MAX_QUANTITY, MIN_QUANTITY, Order, OrderItem, OrderStatusEvent, PaymentMethod
from .status import OrderStatus, OrderType

MAX_LINES = 50

# ---- Input. Prices are not fields here, so any price a client sends is dropped. ----


class OrderLineInputSerializer(serializers.Serializer):
    menu_item = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=MIN_QUANTITY, max_value=MAX_QUANTITY)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')


class QuoteInputSerializer(serializers.Serializer):
    items = OrderLineInputSerializer(many=True, allow_empty=False, max_length=MAX_LINES)
    order_type = serializers.ChoiceField(choices=OrderType.choices)
    address = serializers.IntegerField(min_value=1, required=False, allow_null=True)

    def validate_items(self, items):
        ids = [item['menu_item'] for item in items]
        if len(set(ids)) != len(ids):
            raise serializers.ValidationError('Each dish may appear only once. Change its quantity.')
        return items


class OrderCreateSerializer(QuoteInputSerializer):
    payment_method = serializers.ChoiceField(choices=PaymentMethod.choices)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class StatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=OrderStatus.choices)
    reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')
    from_status = serializers.ChoiceField(choices=OrderStatus.choices, required=False)


class KitchenItemSerializer(serializers.Serializer):
    name = serializers.CharField()
    quantity = serializers.IntegerField()
    note = serializers.CharField()


class KitchenOrderSerializer(serializers.ModelSerializer):
    order_number = serializers.IntegerField(source='id')
    placed_at = serializers.DateTimeField(source='created_at')
    items = KitchenItemSerializer(many=True, read_only=True)
    is_late = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ('order_number', 'items', 'order_type', 'status', 'placed_at', 'is_late')

    def get_is_late(self, order):
        from django.utils import timezone
        return (timezone.now() - order.created_at).total_seconds() > self.context['target_prep_minutes'] * 60


class CancelOrderSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')


# ---- Output ----


class QuoteLineSerializer(serializers.Serializer):
    menu_item = serializers.IntegerField()
    name = serializers.CharField()
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2)
    quantity = serializers.IntegerField()
    note = serializers.CharField()
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2)
    is_available = serializers.BooleanField()


class QuoteSerializer(serializers.Serializer):
    order_type = serializers.CharField()
    lines = QuoteLineSerializer(many=True)
    unavailable_items = serializers.ListField(child=serializers.IntegerField())
    missing_items = serializers.ListField(child=serializers.IntegerField())
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2)
    delivery_fee = serializers.DecimalField(max_digits=10, decimal_places=2)
    tax_rate = serializers.DecimalField(max_digits=5, decimal_places=4)
    tax = serializers.DecimalField(max_digits=10, decimal_places=2)
    total = serializers.DecimalField(max_digits=10, decimal_places=2)
    free_delivery_threshold = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True
    )
    free_delivery_shortfall = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True
    )
    # 0 to 1, for the progress bar. Computed here so the UI never does money arithmetic.
    free_delivery_progress = serializers.DecimalField(
        max_digits=3, decimal_places=2, allow_null=True
    )
    is_accepting_orders = serializers.BooleanField()
    can_order = serializers.BooleanField()


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ('id', 'menu_item', 'name', 'unit_price', 'quantity', 'note', 'line_total')
        read_only_fields = fields


class OrderStatusEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusEvent
        fields = ('from_status', 'to_status', 'created_at')
        read_only_fields = fields


class OrderListSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    order_type_label = serializers.CharField(source='get_order_type_display', read_only=True)
    payment_method_label = serializers.CharField(source='get_payment_method_display', read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    customer_name = serializers.SerializerMethodField()
    is_active = serializers.SerializerMethodField()

    def get_is_active(self, order):
        return not flow.is_terminal(order.status)

    def get_customer_name(self, order):
        return order.user.get_full_name() or order.user.username

    class Meta:
        model = Order
        fields = (
            'id',
            'created_at',
            'order_type',
            'order_type_label',
            'payment_method_label',
            'status',
            'status_label',
            'is_active',
            'total',
            'item_count',
            'customer_name',
        )
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    """The full order for its owner (and managers): snapshots, totals and the status timeline."""

    status_label = serializers.CharField(source='get_status_display', read_only=True)
    order_type_label = serializers.CharField(source='get_order_type_display', read_only=True)
    payment_method_label = serializers.CharField(
        source='get_payment_method_display', read_only=True
    )
    payment_status_label = serializers.CharField(
        source='get_payment_status_display', read_only=True
    )
    items = OrderItemSerializer(many=True, read_only=True)
    events = OrderStatusEventSerializer(many=True, read_only=True)
    address = serializers.SerializerMethodField()
    is_active = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    timeline = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            'id',
            'created_at',
            'order_type',
            'order_type_label',
            'status',
            'status_label',
            'is_active',
            'can_cancel',
            'payment_method',
            'payment_method_label',
            'payment_status',
            'payment_status_label',
            'address',
            'notes',
            'items',
            'subtotal',
            'delivery_fee',
            'tax_rate',
            'tax',
            'total',
            'events',
            'timeline',
        )
        read_only_fields = fields

    def get_timeline(self, order):
        # Same timestamp format as every other date in the API.
        as_text = serializers.DateTimeField().to_representation
        return [
            {**step, 'at': as_text(step['at']) if step['at'] else None}
            for step in services.build_timeline(order)
        ]

    def get_address(self, order):
        if order.order_type != OrderType.DELIVERY:
            return None
        return {
            'label': order.address_label,
            'line1': order.address_line1,
            'area': order.address_area,
            'city': order.address_city,
            'phone': order.address_phone,
            'delivery_notes': order.address_notes,
        }

    def get_is_active(self, order):
        return not flow.is_terminal(order.status)

    def get_can_cancel(self, order):
        """Whether the person asking may cancel right now. The UI shows the button from this."""
        user = self.context['request'].user
        return OrderStatus.CANCELLED in flow.allowed_transitions(
            order.status, order.order_type, user.role, is_owner=order.user_id == user.id
        )


class AdminOrderEventSerializer(serializers.ModelSerializer):
    changed_by = serializers.SerializerMethodField()
    class Meta:
        model = OrderStatusEvent
        fields = ('from_status', 'to_status', 'changed_by', 'created_at')
    def get_changed_by(self, event):
        user = event.changed_by
        return {'id': user.id, 'username': user.username, 'role': user.role} if user else None


class AdminOrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    events = AdminOrderEventSerializer(many=True, read_only=True)
    customer = serializers.SerializerMethodField()
    legal_next_statuses = serializers.SerializerMethodField()
    class Meta:
        model = Order
        fields = ('id', 'created_at', 'order_type', 'status', 'payment_method', 'payment_status',
                  'subtotal', 'delivery_fee', 'tax_rate', 'tax', 'total', 'items', 'events',
                  'customer', 'address_label', 'address_line1', 'address_area', 'address_city',
                  'address_phone', 'address_notes', 'notes', 'cancellation_reason', 'legal_next_statuses')
    def get_customer(self, order):
        return {'id': order.user_id, 'username': order.user.username, 'name': order.user.get_full_name(),
                'email': order.user.email, 'phone': order.address_phone}
    def get_legal_next_statuses(self, order):
        return list(flow.legal_transitions(order.status, order.order_type))
