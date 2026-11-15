"""
Role permission classes. The role is always read from the authenticated user
record in the database, never from anything the client sends.
"""

from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Role


class HasRole(BasePermission):
    """Base class: allows authenticated users whose role is in `allowed_roles`."""

    allowed_roles = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.allowed_roles)


class IsCustomer(HasRole):
    allowed_roles = (Role.CUSTOMER,)


class IsKitchen(HasRole):
    allowed_roles = (Role.KITCHEN,)


class IsManager(HasRole):
    allowed_roles = (Role.MANAGER,)


class IsAdmin(HasRole):
    allowed_roles = (Role.ADMIN,)


class IsManagerOrAdmin(HasRole):
    allowed_roles = (Role.MANAGER, Role.ADMIN)


class IsManagerOrAdminOrReadOnly(IsManagerOrAdmin):
    """Anyone may read; only managers and admins may write."""

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or super().has_permission(request, view)
