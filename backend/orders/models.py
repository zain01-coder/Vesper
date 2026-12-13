from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from .status import OrderStatus, OrderType

# How many of one item a single order may contain.
MIN_QUANTITY = 1
MAX_QUANTITY = 20


class PaymentMethod(models.TextChoices):
    CASH_ON_DELIVERY = 'cash_on_delivery', 'Cash on delivery'


class PaymentStatus(models.TextChoices):
    UNPAID = 'unpaid', 'Unpaid'
    PAID = 'paid', 'Paid'
    REFUNDED = 'refunded', 'Refunded'


def money_field(**kwargs):
    """PKR. Decimal, never float."""
    return models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0'))], **kwargs
    )


class Order(models.Model):
    """
    A placed order. Everything a customer was shown at checkout is copied onto
    the order and its items (prices, tax rate, address), so later edits to the
    menu, the settings or the address book never change a past order.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='orders'
    )
    order_type = models.CharField(max_length=20, choices=OrderType.choices)
    status = models.CharField(
        max_length=20, choices=OrderStatus.choices, default=OrderStatus.PLACED
    )
    payment_method = models.CharField(
        max_length=30, choices=PaymentMethod.choices, default=PaymentMethod.CASH_ON_DELIVERY
    )
    payment_status = models.CharField(
        max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID
    )

    # Snapshot of the delivery address at the time of ordering. Empty unless delivery.
    address_label = models.CharField(max_length=60, blank=True)
    address_line1 = models.CharField(max_length=200, blank=True)
    address_area = models.CharField(max_length=120, blank=True)
    address_city = models.CharField(max_length=80, blank=True)
    address_phone = models.CharField(max_length=20, blank=True)
    address_notes = models.CharField(max_length=300, blank=True)

    notes = models.CharField(max_length=500, blank=True)
    cancellation_reason = models.CharField(max_length=200, blank=True)

    # Totals, computed on the server when the order is placed.
    subtotal = money_field()
    delivery_fee = money_field()
    # Snapshot of the tax rate that produced `tax`.
    tax_rate = models.DecimalField(max_digits=5, decimal_places=4)
    tax = money_field()
    total = money_field()

    # Sent by the client so a repeated submit returns the same order.
    idempotency_key = models.CharField(max_length=80, null=True, blank=True, editable=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')
        indexes = [
            models.Index(fields=('created_at', 'status'), name='order_created_status_idx'),
            models.Index(fields=('order_type', 'created_at'), name='order_type_created_idx'),
            models.Index(fields=('payment_method', 'created_at'), name='order_payment_created_idx'),
            models.Index(fields=('total', 'created_at'), name='order_total_created_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=('user', 'idempotency_key'),
                condition=models.Q(idempotency_key__isnull=False),
                name='order_unique_idempotency_key_per_user',
            ),
        ]

    def __str__(self):
        return f'Order {self.pk} ({self.status})'


class OrderItem(models.Model):
    """One line of an order: a snapshot of the dish as it was when ordered."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    # Kept only as a reference. The order still reads correctly if the dish is deleted.
    menu_item = models.ForeignKey(
        'menu.MenuItem', on_delete=models.SET_NULL, null=True, blank=True, related_name='+'
    )
    name = models.CharField(max_length=120)
    unit_price = money_field()
    quantity = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(MIN_QUANTITY), MaxValueValidator(MAX_QUANTITY)]
    )
    note = models.CharField(max_length=200, blank=True)
    line_total = money_field()

    class Meta:
        ordering = ('id',)

    def __str__(self):
        return f'{self.quantity} x {self.name}'


class OrderStatusEvent(models.Model):
    """Who moved an order to which status, and when. The first event has no from_status."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='events')
    from_status = models.CharField(max_length=20, choices=OrderStatus.choices, blank=True)
    to_status = models.CharField(max_length=20, choices=OrderStatus.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('created_at', 'id')
        indexes = [models.Index(fields=('order', 'to_status', 'created_at'), name='event_order_status_time_idx')]

    def __str__(self):
        return f'Order {self.order_id}: {self.from_status or "new"} -> {self.to_status}'
