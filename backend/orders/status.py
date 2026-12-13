"""
The order status flow. This module is the ONLY place that defines it.

    placed -> confirmed -> preparing -> ready -> out_for_delivery -> delivered   (delivery)
                                              -> completed                      (takeaway, dine-in)
    any status before the end                 -> cancelled

Who may do what:
    kitchen          placed -> confirmed only when auto-confirm is off;
                     confirmed -> preparing, preparing -> ready
    manager, admin   any legal transition
    customer         placed -> cancelled, on their own order only

Nothing here touches the database or HTTP. `orders.services.change_status`
applies a transition and records who made it; the views turn the two
exceptions below into API errors.
"""

from django.db import models

from accounts.models import Role


class OrderType(models.TextChoices):
    DELIVERY = 'delivery', 'Delivery'
    TAKEAWAY = 'takeaway', 'Takeaway'
    DINE_IN = 'dine_in', 'Dine in'


class OrderStatus(models.TextChoices):
    PLACED = 'placed', 'Placed'
    CONFIRMED = 'confirmed', 'Confirmed'
    PREPARING = 'preparing', 'Preparing'
    READY = 'ready', 'Ready'
    OUT_FOR_DELIVERY = 'out_for_delivery', 'Out for delivery'
    DELIVERED = 'delivered', 'Delivered'
    COMPLETED = 'completed', 'Completed'
    CANCELLED = 'cancelled', 'Cancelled'


S = OrderStatus

TERMINAL_STATUSES = frozenset({S.DELIVERED, S.COMPLETED, S.CANCELLED})

# from-status -> statuses it may move to
_FLOW = {
    S.PLACED: (S.CONFIRMED, S.CANCELLED),
    S.CONFIRMED: (S.PREPARING, S.CANCELLED),
    S.PREPARING: (S.READY, S.CANCELLED),
    S.READY: (S.OUT_FOR_DELIVERY, S.COMPLETED, S.CANCELLED),
    S.OUT_FOR_DELIVERY: (S.DELIVERED, S.CANCELLED),
}

# Statuses that exist only for some order types.
_ORDER_TYPES_FOR_STATUS = {
    S.OUT_FOR_DELIVERY: frozenset({OrderType.DELIVERY}),
    S.DELIVERED: frozenset({OrderType.DELIVERY}),
    S.COMPLETED: frozenset({OrderType.TAKEAWAY, OrderType.DINE_IN}),
}

_KITCHEN_TRANSITIONS = frozenset({(S.PLACED, S.CONFIRMED), (S.CONFIRMED, S.PREPARING), (S.PREPARING, S.READY)})
_CUSTOMER_TRANSITIONS = frozenset({(S.PLACED, S.CANCELLED)})
_ANY_LEGAL_TRANSITION_ROLES = frozenset({Role.MANAGER, Role.ADMIN})


class IllegalTransition(Exception):
    """The order cannot move from its current status to the requested one."""


class TransitionNotAllowed(Exception):
    """The transition is legal, but this actor's role may not perform it."""


def is_terminal(status):
    return status in TERMINAL_STATUSES


def legal_transitions(status, order_type):
    """Every status an order of this type may move to from `status`."""
    return tuple(
        target
        for target in _FLOW.get(status, ())
        if order_type in _ORDER_TYPES_FOR_STATUS.get(target, OrderType.values)
    )


def next_status(status, order_type):
    """The next step forward for this order type (never cancellation), or None at the end."""
    for target in legal_transitions(status, order_type):
        if target != S.CANCELLED:
            return target
    return None


def expected_path(order_type):
    """Every status an order of this type passes through when nothing goes wrong."""
    path = [S.PLACED]
    while (following := next_status(path[-1], order_type)) is not None:
        path.append(following)
    return tuple(path)


def role_may_transition(role, from_status, to_status, *, is_owner):
    if role in _ANY_LEGAL_TRANSITION_ROLES:
        return True
    if role == Role.KITCHEN:
        if (from_status, to_status) == (S.PLACED, S.CONFIRMED):
            from core.models import RestaurantSettings
            return not RestaurantSettings.load().auto_confirm_orders
        return (from_status, to_status) in _KITCHEN_TRANSITIONS
    if role == Role.CUSTOMER:
        return is_owner and (from_status, to_status) in _CUSTOMER_TRANSITIONS
    return False


def allowed_transitions(status, order_type, role, *, is_owner):
    """The statuses this actor may move the order to right now."""
    return tuple(
        target
        for target in legal_transitions(status, order_type)
        if role_may_transition(role, status, target, is_owner=is_owner)
    )


def check_transition(status, order_type, to_status, role, *, is_owner):
    """Raise unless this actor may move an order of this type from `status` to `to_status`."""
    if to_status not in legal_transitions(status, order_type):
        raise IllegalTransition(
            f'An order that is "{OrderStatus(status).label}" cannot become '
            f'"{OrderStatus(to_status).label}".'
        )
    if not role_may_transition(role, status, to_status, is_owner=is_owner):
        raise TransitionNotAllowed('You are not allowed to make this status change.')
