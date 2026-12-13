from decimal import Decimal

from django.conf import settings as django_settings
from django.db import migrations, models


def seed_sample_defaults(apps, schema_editor):
    # Sample operational data belongs in local development databases only.
    if not django_settings.DEBUG:
        return
    Settings = apps.get_model('core', 'RestaurantSettings')
    OpeningHours = apps.get_model('core', 'OpeningHours')
    settings, _ = Settings.objects.get_or_create(pk=1)
    if not settings.is_accepting_orders and settings.tax_rate == Decimal('0') and settings.delivery_fee == Decimal('0') and settings.free_delivery_threshold is None:
        settings.is_accepting_orders = True
        settings.save(update_fields=['is_accepting_orders'])
    for weekday in range(7):
        OpeningHours.objects.get_or_create(
            weekday=weekday,
            defaults={'is_closed': False, 'opens_at': '17:00', 'closes_at': '23:00'},
        )


class Migration(migrations.Migration):
    dependencies = [('core', '0007_alter_restaurantsettings_contact_phone')]

    operations = [
        migrations.AlterField(
            model_name='restaurantsettings', name='is_accepting_orders',
            field=models.BooleanField(default=True, help_text='SAMPLE: true until the owner confirms order acceptance.'),
        ),
        migrations.AlterField(
            model_name='openinghours', name='is_closed',
            field=models.BooleanField(default=False, help_text='SAMPLE: open 17:00 to 23:00 until confirmed'),
        ),
        migrations.RunPython(seed_sample_defaults, migrations.RunPython.noop),
    ]
