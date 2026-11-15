from rest_framework import serializers

from .models import Category, DietaryTag, MenuItem


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'display_order')


class MenuItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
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
        )

    def validate_tags(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError('Tags must not repeat.')
        return value
