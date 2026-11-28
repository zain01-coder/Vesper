from rest_framework import serializers

from .models import Category, DietaryTag, MenuItem


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'display_order')


class MenuItemSerializer(serializers.ModelSerializer):
    """
    Public serializer: returns the image URL as an absolute URL or null.
    Prices and availability come from the server, never the client.
    """

    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    image_url = serializers.SerializerMethodField()
    tags = serializers.ListField(
        child=serializers.ChoiceField(choices=DietaryTag.choices), required=False
    )

    class Meta:
        model = MenuItem
        fields = (
            'id',
            'name',
            'description',
            'price',
            'category',
            'category_name',
            'category_slug',
            'is_available',
            'display_order',
            'tags',
            'image_url',
        )

    def validate_tags(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError('Tags must not repeat.')
        return value

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(obj.image.url)
        return obj.image.url


class MenuItemWriteSerializer(serializers.ModelSerializer):
    """
    Manager/admin serializer for creating and updating menu items.
    Does not accept an image field: images are uploaded via a separate endpoint.
    """

    tags = serializers.ListField(
        child=serializers.ChoiceField(choices=DietaryTag.choices), required=False
    )

    class Meta:
        model = MenuItem
        fields = (
            'id',
            'name',
            'description',
            'price',
            'category',
            'is_available',
            'display_order',
            'tags',
        )

    def validate_tags(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError('Tags must not repeat.')
        return value


class DisplayOrderSerializer(serializers.Serializer):
    """Input for reordering items or categories: a list of {id, display_order}."""

    id = serializers.IntegerField(min_value=1)
    display_order = serializers.IntegerField(min_value=0)


class ImageUploadSerializer(serializers.Serializer):
    """Validates the uploaded image file."""

    image = serializers.ImageField()

    def validate_image(self, value):
        from .models import validate_menu_image

        validate_menu_image(value)
        return value
