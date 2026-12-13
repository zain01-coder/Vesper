from django.contrib import admin
from .models import Reservation, ReservationStatusEvent, Table


@admin.register(Table)
class TableAdmin(admin.ModelAdmin):
    list_display = ('label', 'capacity', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('label',)


class ReservationStatusEventInline(admin.TabularInline):
    model = ReservationStatusEvent
    extra = 0
    readonly_fields = ('from_status', 'to_status', 'changed_by', 'created_at')


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = ('starts_at', 'table', 'party_size', 'status', 'contact_name', 'contact_phone')
    list_filter = ('status', 'table')
    search_fields = ('contact_name', 'contact_phone')
    inlines = (ReservationStatusEventInline,)
