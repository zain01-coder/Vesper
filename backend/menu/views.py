from django.db import transaction
from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsManagerOrAdmin, IsManagerOrAdminOrReadOnly

from .models import Category, MenuItem
from .serializers import (
    CategorySerializer,
    DisplayOrderSerializer,
    ImageUploadSerializer,
    MenuItemSerializer,
    MenuItemWriteSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    """Public read; managers and admins may create, update and delete."""

    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsManagerOrAdminOrReadOnly]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                {'detail': 'Move or delete the items in this category first.'}
            )


class MenuItemViewSet(viewsets.ModelViewSet):
    """
    Public read; managers and admins may create, update and delete.

    Unavailable items are included and flagged with `is_available: false` so
    the menu can show them as sold out. Filter with `?category=<slug>`.
    """

    permission_classes = [IsManagerOrAdminOrReadOnly]

    def get_queryset(self):
        queryset = MenuItem.objects.select_related('category')
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category__slug=category)
        return queryset

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return MenuItemWriteSerializer
        return MenuItemSerializer

    def get_serializer_context(self):
        return {'request': self.request}

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        output = MenuItemSerializer(item, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        output = MenuItemSerializer(item, context={'request': request})
        return Response(output.data)

    @action(detail=True, methods=['post'], url_path='toggle-availability')
    def toggle_availability(self, request, pk=None):
        """Quick toggle for item availability."""
        item = self.get_object()
        item.is_available = not item.is_available
        item.save(update_fields=['is_available', 'updated_at'])
        return Response(MenuItemSerializer(item, context={'request': request}).data)


class ItemImageView(APIView):
    """
    Upload or remove the image for a menu item. Manager and admin only.
    POST with multipart/form-data containing an `image` field.
    DELETE removes the current image.
    """

    permission_classes = [IsManagerOrAdmin]
    parser_classes = [MultiPartParser]

    def get_item(self, pk):
        try:
            return MenuItem.objects.select_related('category').get(pk=pk)
        except MenuItem.DoesNotExist:
            from django.http import Http404

            raise Http404

    def post(self, request, pk):
        item = self.get_item(pk)
        serializer = ImageUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Save the new image (the model's save() deletes the old file).
        item.image = serializer.validated_data['image']
        item.save(update_fields=['image', 'updated_at'])
        return Response(MenuItemSerializer(item, context={'request': request}).data)

    def delete(self, request, pk):
        item = self.get_item(pk)
        if item.image:
            item.delete_image_file()
            item.image = None
            item.save(update_fields=['image', 'updated_at'])
        return Response(MenuItemSerializer(item, context={'request': request}).data)


class DisplayOrderView(APIView):
    """
    Reorder items or categories. Manager and admin only.
    POST a list of {id, display_order} pairs.
    URL param `type` = 'item' (default) or 'category'.
    """

    permission_classes = [IsManagerOrAdmin]

    def post(self, request):
        order_type = request.query_params.get('type', 'item')
        serializer = DisplayOrderSerializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)

        Model = MenuItem if order_type == 'item' else Category
        updates = {entry['id']: entry['display_order'] for entry in serializer.validated_data}

        with transaction.atomic():
            objects = Model.objects.filter(id__in=updates.keys())
            for obj in objects:
                obj.display_order = updates[obj.id]
            Model.objects.bulk_update(objects, ['display_order'])

        return Response({'updated': len(updates)})
