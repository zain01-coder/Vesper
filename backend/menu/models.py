from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models


class DietaryTag(models.TextChoices):
    VEGETARIAN = 'vegetarian', 'Vegetarian'
    VEGAN = 'vegan', 'Vegan'
    SPICY = 'spicy', 'Spicy'
    CONTAINS_NUTS = 'contains_nuts', 'Contains nuts'
    CONTAINS_DAIRY = 'contains_dairy', 'Contains dairy'
    GLUTEN_FREE = 'gluten_free', 'Gluten free'


def validate_tags(value):
    if not isinstance(value, list):
        raise ValidationError('Tags must be a list.')
    unknown = [tag for tag in value if tag not in DietaryTag.values]
    if unknown:
        raise ValidationError(f'Unknown dietary tags: {", ".join(map(str, unknown))}.')
    if len(set(value)) != len(value):
        raise ValidationError('Tags must not repeat.')


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    description = models.CharField(max_length=240, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ('display_order', 'name')
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class MenuItem(models.Model):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='items')
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    # PKR. Decimal, never float.
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0'))]
    )
    is_available = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    # Dietary markers: a list of DietaryTag values.
    tags = models.JSONField(default=list, blank=True, validators=[validate_tags])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('category__display_order', 'display_order', 'name')
        constraints = [
            models.UniqueConstraint(
                fields=('category', 'name'), name='menu_item_unique_name_per_category'
            ),
            models.CheckConstraint(
                condition=models.Q(price__gte=0), name='menu_item_price_not_negative'
            ),
        ]

    def __str__(self):
        return self.name
