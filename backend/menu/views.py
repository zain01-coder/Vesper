from django.db.models import ProtectedError
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError

from accounts.permissions import IsManagerOrAdminOrReadOnly

from .models import Category, MenuItem
from .serializers import CategorySerializer, MenuItemSerializer


class CategoryViewSet(viewsets.ModelViewSet):
    """Public read; managers and admins may create, update and delete."""

    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsManagerOrAdminOrReadOnly]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError('Move or delete the items in this category first.')


class MenuItemViewSet(viewsets.ModelViewSet):
    """
    Public read; managers and admins may create, update and delete.

    Unavailable items are included and flagged with `is_available: false` so
    the menu can show them as sold out. Filter with `?category=<slug>`.
    """

    serializer_class = MenuItemSerializer
    permission_classes = [IsManagerOrAdminOrReadOnly]

    def get_queryset(self):
        queryset = MenuItem.objects.select_related('category')
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category__slug=category)
        return queryset
