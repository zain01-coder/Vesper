from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import Address, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    list_display = ('username', 'email', 'email_verified', 'role', 'is_active', 'is_staff')
    list_filter = ('email_verified', 'role', 'is_active', 'is_staff')
    fieldsets = DjangoUserAdmin.fieldsets + (
        ('Restaurant role', {'fields': ('role',)}),
        ('Email verification', {'fields': ('email_verified',)}),
    )
    add_fieldsets = DjangoUserAdmin.add_fieldsets + (
        ('Restaurant role', {'fields': ('email', 'role')}),
    )


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ('label', 'user', 'area', 'city', 'phone', 'is_default')
    search_fields = ('user__username', 'label', 'area')
