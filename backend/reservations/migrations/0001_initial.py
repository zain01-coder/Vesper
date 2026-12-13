from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import RangeOperators
from django.contrib.postgres.operations import BtreeGistExtension
from django.db import migrations, models
from django.db.models import F, Func, Q
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [('accounts', '0001_initial'), ('core', '0002_booking_rules')]
    operations = [
        BtreeGistExtension(),
        migrations.CreateModel(
            name='Table',
            fields=[('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                    ('label', models.CharField(max_length=40, unique=True)), ('capacity', models.PositiveSmallIntegerField()),
                    ('is_active', models.BooleanField(default=True))],
            options={'ordering': ('capacity', 'label'), 'constraints': [models.CheckConstraint(condition=Q(('capacity__gte', 1)), name='reservation_table_capacity_positive')]},
        ),
        migrations.CreateModel(
            name='Reservation',
            fields=[('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                    ('party_size', models.PositiveSmallIntegerField()), ('starts_at', models.DateTimeField()), ('ends_at', models.DateTimeField()),
                    ('status', models.CharField(choices=[('requested', 'Requested'), ('confirmed', 'Confirmed'), ('seated', 'Seated'), ('completed', 'Completed'), ('cancelled', 'Cancelled'), ('no_show', 'No show')], default='requested', max_length=12)),
                    ('contact_name', models.CharField(blank=True, max_length=120)), ('contact_phone', models.CharField(max_length=20)),
                    ('notes', models.CharField(blank=True, max_length=500)), ('created_at', models.DateTimeField(auto_now_add=True)),
                    ('table', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='reservations', to='reservations.table')),
                    ('user', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='reservations', to=settings.AUTH_USER_MODEL))],
            options={'ordering': ('starts_at', 'id'), 'constraints': [
                models.CheckConstraint(condition=Q(('party_size__gte', 1)), name='reservation_party_positive'),
                models.CheckConstraint(condition=Q(('ends_at__gt', F('starts_at'))), name='reservation_end_after_start'),
                ExclusionConstraint(name='reservation_no_active_table_overlap', expressions=[(F('table'), RangeOperators.EQUAL), (Func(F('starts_at'), F('ends_at'), function='TSTZRANGE'), RangeOperators.OVERLAPS)], condition=Q(('status__in', ('requested', 'confirmed', 'seated')))),
            ], 'indexes': [models.Index(fields=['starts_at', 'status'], name='reservation_day_status_idx')]},
        ),
        migrations.CreateModel(
            name='ReservationStatusEvent',
            fields=[('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                    ('from_status', models.CharField(blank=True, choices=[('requested', 'Requested'), ('confirmed', 'Confirmed'), ('seated', 'Seated'), ('completed', 'Completed'), ('cancelled', 'Cancelled'), ('no_show', 'No show')], max_length=12)),
                    ('to_status', models.CharField(choices=[('requested', 'Requested'), ('confirmed', 'Confirmed'), ('seated', 'Seated'), ('completed', 'Completed'), ('cancelled', 'Cancelled'), ('no_show', 'No show')], max_length=12)),
                    ('created_at', models.DateTimeField(auto_now_add=True)),
                    ('changed_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
                    ('reservation', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='events', to='reservations.reservation'))],
            options={'ordering': ('created_at', 'id')},
        ),
    ]
