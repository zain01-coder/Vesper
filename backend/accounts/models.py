from django.conf import settings
from django.contrib.auth.models import AbstractUser, UserManager as DjangoUserManager
from django.core.validators import RegexValidator
from django.db import models


class Role(models.TextChoices):
    CUSTOMER = 'customer', 'Customer'
    KITCHEN = 'kitchen', 'Kitchen'
    MANAGER = 'manager', 'Manager'
    ADMIN = 'admin', 'Admin'


class UserManager(DjangoUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault('role', Role.ADMIN)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    """
    Project user. `role` drives every API permission check and is only ever
    set on the server (admin site / staff tooling), never from client input.
    """

    Role = Role

    email = models.EmailField('email address', unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)
    email_verified = models.BooleanField(default=False)
    token_version = models.PositiveIntegerField(default=0, editable=False)

    objects = UserManager()

    def __str__(self):
        return f'{self.username} ({self.role})'

phone_validator = RegexValidator(
    r'^\+?[0-9][0-9 \-]{6,18}$', 'Enter a phone number, digits only, with an optional leading +.'
)


class Address(models.Model):
    """A delivery address saved by a user. Orders copy it; they never point at it."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='addresses')
    label = models.CharField(max_length=60)
    line1 = models.CharField(max_length=200)
    area = models.CharField(max_length=120)
    city = models.CharField(max_length=80, default='Lahore')
    phone = models.CharField(max_length=20, validators=[phone_validator])
    delivery_notes = models.CharField(max_length=300, blank=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-is_default', 'label', 'id')
        verbose_name_plural = 'addresses'
        constraints = [
            models.UniqueConstraint(
                fields=('user',),
                condition=models.Q(is_default=True),
                name='address_one_default_per_user',
            ),
        ]

    def __str__(self):
        return f'{self.label}: {self.line1}, {self.area}'


class StaffAuditEvent(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    target = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='staff_audit_events')
    field = models.CharField(max_length=20)
    from_value = models.CharField(max_length=30)
    to_value = models.CharField(max_length=30)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at', '-id')
