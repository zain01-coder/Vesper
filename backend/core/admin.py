from django.contrib import admin

from .models import OpeningHours, RestaurantSettings


@admin.register(RestaurantSettings)
class RestaurantSettingsAdmin(admin.ModelAdmin):
    list_display = (
        '__str__',
        'tax_rate',
        'delivery_fee',
        'free_delivery_threshold',
        'is_accepting_orders',
        'booking_slot_minutes',
        'default_dining_minutes',
        'maximum_party_size',
    )

    def has_add_permission(self, request):
        return not RestaurantSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(OpeningHours)
class OpeningHoursAdmin(admin.ModelAdmin):
    list_display = ('weekday', 'is_closed', 'opens_at', 'closes_at')
    ordering = ('weekday',)
