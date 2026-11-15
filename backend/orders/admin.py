from django.contrib import admin

from .models import Order, OrderItem, OrderStatusEvent


class ReadOnlyInline(admin.TabularInline):
    extra = 0
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


class OrderItemInline(ReadOnlyInline):
    model = OrderItem


class OrderStatusEventInline(ReadOnlyInline):
    model = OrderStatusEvent


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """
    Read-only on purpose. Totals are snapshots, and status changes must go
    through the API so the flow rules apply and the change is recorded.
    """

    list_display = ('id', 'user', 'order_type', 'status', 'payment_status', 'total', 'created_at')
    list_filter = ('status', 'order_type', 'payment_status')
    search_fields = ('id', 'user__username', 'user__email')
    inlines = [OrderItemInline, OrderStatusEventInline]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
