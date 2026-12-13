"""
Order business logic: pricing, placing an order and changing its status.

Money rules (all amounts PKR, all Decimal):
    subtotal      sum of unit price x quantity, from the CURRENT menu
    delivery fee  charged on delivery orders only; waived when the subtotal
                  reaches the free-delivery threshold
    tax           subtotal x tax rate, rounded half up to 2 places
    total         subtotal + delivery fee + tax

The tax rate, delivery fee and threshold come from core.RestaurantSettings.
The client only ever sends item ids, quantities and notes.
"""

from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

from django.db import IntegrityError, transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.models import Address
from core.models import RestaurantSettings
from menu.models import MenuItem

from . import status as flow
from .exceptions import IllegalTransitionError, NotAcceptingOrders, StaleTransitionError
from .models import Order, OrderItem, OrderStatusEvent
from .status import OrderStatus, OrderType

CENT = Decimal('0.01')
ZERO = Decimal('0.00')


def _money(value):
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


@dataclass
class QuoteLine:
    menu_item: int
    name: str
    unit_price: Decimal
    quantity: int
    note: str
    line_total: Decimal
    is_available: bool


@dataclass
class Quote:
    order_type: str
    lines: list = field(default_factory=list)
    # Requested item ids that no longer exist on the menu.
    missing_items: list = field(default_factory=list)
    subtotal: Decimal = ZERO
    delivery_fee: Decimal = ZERO
    tax_rate: Decimal = ZERO
    tax: Decimal = ZERO
    total: Decimal = ZERO
    free_delivery_threshold: Decimal | None = None
    # How much more the customer must add for free delivery. None when it does not apply.
    free_delivery_shortfall: Decimal | None = None
    is_accepting_orders: bool = False

    @property
    def unavailable_items(self):
        return [line.menu_item for line in self.lines if not line.is_available]

    @property
    def free_delivery_progress(self):
        """How far the subtotal is towards free delivery, 0 to 1. None when it does not apply."""
        if self.free_delivery_shortfall is None or not self.free_delivery_threshold:
            return None
        reached = self.free_delivery_threshold - self.free_delivery_shortfall
        return (reached / self.free_delivery_threshold).quantize(CENT, rounding=ROUND_HALF_UP)

    @property
    def can_order(self):
        return (
            self.is_accepting_orders
            and not self.missing_items
            and not self.unavailable_items
            and any(line.is_available for line in self.lines)
        )


def build_quote(items, order_type):
    """
    Price a basket from current menu data and settings.

    `items` is a list of {'menu_item': id, 'quantity': n, 'note': str}.
    Unavailable items are listed but left out of the totals; ids that no
    longer exist are reported in `missing_items`. Nothing is rejected here, so
    the cart can always show the customer what is wrong.
    """
    settings = RestaurantSettings.load()
    menu = MenuItem.objects.in_bulk([item['menu_item'] for item in items])

    quote = Quote(
        order_type=order_type,
        tax_rate=settings.tax_rate,
        is_accepting_orders=settings.is_accepting_orders,
    )
    for item in items:
        menu_item = menu.get(item['menu_item'])
        if menu_item is None:
            quote.missing_items.append(item['menu_item'])
            continue
        line_total = _money(menu_item.price * item['quantity'])
        quote.lines.append(
            QuoteLine(
                menu_item=menu_item.id,
                name=menu_item.name,
                unit_price=menu_item.price,
                quantity=item['quantity'],
                note=item.get('note', ''),
                line_total=line_total,
                is_available=menu_item.is_available,
            )
        )
        if menu_item.is_available:
            quote.subtotal += line_total

    if order_type == OrderType.DELIVERY and quote.subtotal > ZERO:
        threshold = settings.free_delivery_threshold
        quote.free_delivery_threshold = threshold
        if threshold is not None and quote.subtotal >= threshold:
            quote.free_delivery_shortfall = ZERO
        else:
            quote.delivery_fee = settings.delivery_fee
            if threshold is not None:
                quote.free_delivery_shortfall = threshold - quote.subtotal

    quote.tax = _money(quote.subtotal * settings.tax_rate)
    quote.total = quote.subtotal + quote.delivery_fee + quote.tax
    return quote


def get_user_address(user, address_id):
    """The user's own saved address, or a validation error. Never another user's."""
    address = Address.objects.filter(user=user, pk=address_id).first()
    if address is None:
        raise ValidationError({'address': ['Choose one of your saved addresses.']})
    return address


def _reject_unorderable(quote):
    problems = []
    if quote.missing_items:
        problems.append('Some items are no longer on the menu. Remove them to continue.')
    unavailable = [line.name for line in quote.lines if not line.is_available]
    if unavailable:
        problems.append(f'Sold out right now: {", ".join(unavailable)}. Remove to continue.')
    if problems:
        raise ValidationError({'items': problems})


def place_order(user, data, idempotency_key=None):
    """
    Create an order for `user` from validated checkout data.
    Returns (order, created). A repeated idempotency key returns the first order.
    """
    if idempotency_key:
        existing = Order.objects.filter(user=user, idempotency_key=idempotency_key).first()
        if existing:
            return existing, False

    settings = RestaurantSettings.load()
    if settings.require_verified_email_to_order and not user.email_verified:
        raise PermissionDenied(
            'Verify your email address before placing an order. Open your account to request a new verification email, then follow the link.'
        )

    quote = build_quote(data['items'], data['order_type'])
    if not quote.is_accepting_orders:
        raise NotAcceptingOrders()
    _reject_unorderable(quote)

    address = None
    if data['order_type'] == OrderType.DELIVERY:
        if not data.get('address'):
            raise ValidationError({'address': ['Choose a delivery address.']})
        address = get_user_address(user, data['address'])

    try:
        with transaction.atomic():
            order = Order.objects.create(
                user=user,
                order_type=data['order_type'],
                payment_method=data['payment_method'],
                notes=data.get('notes', ''),
                subtotal=quote.subtotal,
                delivery_fee=quote.delivery_fee,
                tax_rate=quote.tax_rate,
                tax=quote.tax,
                total=quote.total,
                idempotency_key=idempotency_key or None,
                **(
                    {
                        'address_label': address.label,
                        'address_line1': address.line1,
                        'address_area': address.area,
                        'address_city': address.city,
                        'address_phone': address.phone,
                        'address_notes': address.delivery_notes,
                    }
                    if address
                    else {}
                ),
            )
            OrderItem.objects.bulk_create(
                OrderItem(
                    order=order,
                    menu_item_id=line.menu_item,
                    name=line.name,
                    unit_price=line.unit_price,
                    quantity=line.quantity,
                    note=line.note,
                    line_total=line.line_total,
                )
                for line in quote.lines
            )
            OrderStatusEvent.objects.create(
                order=order, from_status='', to_status=OrderStatus.PLACED, changed_by=user
            )
            if settings.auto_confirm_orders:
                # Auto-confirmation still follows the one canonical status graph.
                if OrderStatus.CONFIRMED not in flow.legal_transitions(order.status, order.order_type):
                    raise IllegalTransitionError('A placed order cannot be auto-confirmed in the current flow.')
                record_transition(order, OrderStatus.CONFIRMED, changed_by=None)
    except IntegrityError:
        # Two submits with the same key raced: the other one won, so return its order.
        existing = Order.objects.filter(user=user, idempotency_key=idempotency_key).first()
        if idempotency_key and existing:
            return existing, False
        raise
    return order, True


def change_status(order_id, to_status, actor, reason='', expected_status=None):
    """
    Move an order to `to_status` on behalf of `actor`, enforcing the flow and
    the role rules in orders.status, and record who did it. The row is locked
    so two simultaneous changes cannot both succeed.
    """
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        # A repeated click is safe; a request based on an older screen is not.
        if order.status == to_status and expected_status is not None:
            return order
        if expected_status and order.status != expected_status:
            raise StaleTransitionError(
                f'This order has already moved to "{order.get_status_display()}". Refresh and try again.'
            )
        try:
            flow.check_transition(
                order.status,
                order.order_type,
                to_status,
                actor.role,
                is_owner=order.user_id == actor.id,
            )
        except flow.IllegalTransition as exc:
            raise IllegalTransitionError(str(exc))
        except flow.TransitionNotAllowed as exc:
            raise PermissionDenied(str(exc))

        record_transition(order, to_status, changed_by=actor, reason=reason)
    return order


def record_transition(order, to_status, changed_by, reason=''):
    """
    Write a status change and its event. Checks nothing: the caller must have
    locked the row and checked the transition against orders.status first.
    """
    from_status = order.status
    order.status = to_status
    update_fields = ['status', 'updated_at']
    if to_status == OrderStatus.CANCELLED and reason:
        order.cancellation_reason = reason
        update_fields.append('cancellation_reason')
    order.save(update_fields=update_fields)
    OrderStatusEvent.objects.create(
        order=order, from_status=from_status, to_status=to_status, changed_by=changed_by
    )


def build_timeline(order):
    """
    The order's progress as a list of steps for the tracking page:
    {'status', 'label', 'state': done | current | upcoming, 'at': when reached or None}.

    Reached steps come from the recorded status events. Steps still to come
    come from the flow in orders.status, so the UI never has to know the flow.
    A cancelled order shows only what actually happened.
    """
    reached = {event.to_status: event.created_at for event in order.events.all()}

    if order.status == OrderStatus.CANCELLED:
        statuses = list(reached)
    else:
        statuses = flow.expected_path(order.order_type)

    steps = []
    for step in statuses:
        if step == order.status:
            state = 'current'
        elif step in reached:
            state = 'done'
        else:
            state = 'upcoming'
        steps.append(
            {
                'status': step,
                'label': OrderStatus(step).label,
                'state': state,
                'at': reached.get(step),
            }
        )
    return steps
