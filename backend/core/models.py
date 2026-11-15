from decimal import Decimal

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class RestaurantSettings(models.Model):
    """
    The restaurant's pricing and ordering switches. There is exactly one row.

    Every order total is computed from these values, so they are never written
    as numbers in code. The field defaults are neutral ("not configured yet"):
    no tax, no delivery fee and not accepting orders. Real values are entered
    in the admin site; `seed_settings` fills in clearly marked SAMPLE values
    for development.
    """

    SINGLETON_PK = 1

    # A fraction, e.g. 0.1600 for 16%.
    tax_rate = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0')), MaxValueValidator(Decimal('1'))],
    )
    # PKR, charged on delivery orders only.
    delivery_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
    )
    # PKR. Delivery is free when the items subtotal reaches this. Empty = never free.
    free_delivery_threshold = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0'))],
    )
    is_accepting_orders = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'restaurant settings'
        verbose_name_plural = 'restaurant settings'

    def __str__(self):
        return 'Restaurant settings'

    def save(self, *args, **kwargs):
        self.pk = self.SINGLETON_PK
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise models.ProtectedError('The restaurant settings row cannot be deleted.', [self])

    @classmethod
    def load(cls):
        settings, _ = cls.objects.get_or_create(pk=cls.SINGLETON_PK)
        return settings
