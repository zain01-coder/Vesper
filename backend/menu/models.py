import os
import uuid
from decimal import Decimal

from django.conf import settings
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


ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_DIMENSION = 4096  # px


def validate_menu_image(file):
    """
    Validate uploaded images by real content inspection, not just the extension.
    Allowed: JPEG, PNG, WebP. Max 5 MB, max 4096px per side.
    """
    from PIL import Image

    if file.size > MAX_IMAGE_SIZE:
        raise ValidationError(f'Image must be under {MAX_IMAGE_SIZE // (1024 * 1024)} MB.')

    # Check the actual image content, not the file extension.
    try:
        image = Image.open(file)
        image.verify()
    except Exception:
        raise ValidationError('Upload a valid image (JPEG, PNG or WebP).')

    mime = Image.MIME.get(image.format)
    if mime not in ALLOWED_IMAGE_TYPES:
        raise ValidationError(
            f'Image type "{image.format}" is not allowed. Use JPEG, PNG or WebP.'
        )

    # Re-open after verify() (verify consumes the stream).
    file.seek(0)
    image = Image.open(file)
    width, height = image.size
    if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
        raise ValidationError(
            f'Image dimensions must not exceed {MAX_IMAGE_DIMENSION}x{MAX_IMAGE_DIMENSION} pixels.'
        )
    file.seek(0)


def menu_image_upload_path(instance, filename):
    """Store images under menu_images/ with a random filename to prevent guessing.

    On Cloudinary the path is prefixed with this project's folder (settings.MEDIA_FOLDER).
    """
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ('.jpg', '.jpeg', '.png', '.webp'):
        ext = '.jpg'
    return f'{settings.MEDIA_FOLDER}menu_images/{uuid.uuid4().hex}{ext}'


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
    image = models.ImageField(
        upload_to=menu_image_upload_path,
        blank=True,
        null=True,
        validators=[validate_menu_image],
    )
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

    def delete_image_file(self):
        """Remove the image file from storage if it exists."""
        if self.image and self.image.storage.exists(self.image.name):
            self.image.storage.delete(self.image.name)

    def save(self, *args, **kwargs):
        # When updating, delete the old image file if the image changed.
        if self.pk:
            try:
                old = MenuItem.objects.get(pk=self.pk)
                if old.image and old.image != self.image:
                    old.delete_image_file()
            except MenuItem.DoesNotExist:
                pass
        super().save(*args, **kwargs)
