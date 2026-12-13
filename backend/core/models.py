from decimal import Decimal

from django.core.validators import MaxValueValidator, MinValueValidator
from django.core.validators import RegexValidator
from django.db import models


class RestaurantSettings(models.Model):
    """
    The restaurant's pricing and ordering switches. There is exactly one row.

    Every order total is computed from these values, so they are never written
    as numbers in code. Field defaults and the `seed_settings` command are
    clearly marked SAMPLE values for development; owners edit them through
    the admin settings page before launch.
    """

    SINGLETON_PK = 1

    # Clearly marked SAMPLE defaults; owners should replace these before launch.
    restaurant_name = models.CharField(max_length=120, default='VESPER (SAMPLE)')
    contact_phone = models.CharField(
        max_length=24,
        default='+920000000000',
        validators=[RegexValidator(r'^\+?[0-9][0-9 \-]{6,18}$', 'Enter a valid phone number.')],
        help_text='SAMPLE: +920000000000; replace with the restaurant phone.',
    )

    # A fraction, e.g. 0.1600 for 16%.
    tax_rate = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0')), MaxValueValidator(Decimal('1'))],
        help_text='SAMPLE: 0.0000 until the owner confirms the tax rate.',
    )
    # PKR, charged on delivery orders only.
    delivery_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text='SAMPLE: 0.00 PKR until the owner confirms the delivery fee.',
    )
    # PKR. Delivery is free when the items subtotal reaches this. Empty = never free.
    free_delivery_threshold = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0'))],
        help_text='SAMPLE: no free-delivery threshold until the owner confirms one.',
    )
    is_accepting_orders = models.BooleanField(default=True, help_text='SAMPLE: true until the owner confirms order acceptance.')
    # SAMPLE: manual order confirmation until the owner chooses a workflow.
    auto_confirm_orders = models.BooleanField(default=False, help_text='SAMPLE: false')
    # SAMPLE: replace with the restaurant's normal preparation target.
    target_prep_minutes = models.PositiveSmallIntegerField(default=30, help_text='SAMPLE: 30 minutes')
    # SAMPLE booking rules for local development. Replace with real restaurant values.
    booking_slot_minutes = models.PositiveSmallIntegerField(default=30, help_text='SAMPLE: 30 minutes')
    default_dining_minutes = models.PositiveSmallIntegerField(default=90, help_text='SAMPLE: 90 minutes')
    maximum_party_size = models.PositiveSmallIntegerField(default=12, help_text='SAMPLE: 12 guests')
    booking_window_days = models.PositiveSmallIntegerField(default=30, help_text='SAMPLE: 30 days')
    minimum_lead_minutes = models.PositiveSmallIntegerField(default=60, help_text='SAMPLE: 60 minutes')
    cancellation_cutoff_hours = models.PositiveSmallIntegerField(default=4, help_text='SAMPLE: 4 hours')
    require_verified_email_to_order = models.BooleanField(
        default=False,
        help_text='SAMPLE: false. Require customer email verification before order placement.',
    )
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


class OpeningHours(models.Model):
    """Per-weekday hours in Asia/Karachi. A close time earlier than open means next day."""

    WEEKDAYS = ((0, 'Monday'), (1, 'Tuesday'), (2, 'Wednesday'), (3, 'Thursday'), (4, 'Friday'), (5, 'Saturday'), (6, 'Sunday'))
    weekday = models.PositiveSmallIntegerField(choices=WEEKDAYS, unique=True)
    is_closed = models.BooleanField(default=False, help_text='SAMPLE: open 17:00 to 23:00 until confirmed')
    opens_at = models.TimeField(default='17:00')
    closes_at = models.TimeField(default='23:00')

    class Meta:
        ordering = ('weekday',)
        verbose_name_plural = 'opening hours'

    def clean(self):
        from django.core.exceptions import ValidationError
        if not self.is_closed and self.opens_at == self.closes_at:
            raise ValidationError({'closes_at': 'Opening and closing times cannot be identical.'})

    def __str__(self):
        return f'{self.get_weekday_display()}: ' + ('Closed' if self.is_closed else f'{self.opens_at} - {self.closes_at}')
