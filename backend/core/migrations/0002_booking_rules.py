from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('core', '0001_initial')]
    operations = [
        migrations.AddField('restaurantsettings', 'booking_slot_minutes', models.PositiveSmallIntegerField(default=30, help_text='SAMPLE: 30 minutes')),
        migrations.AddField('restaurantsettings', 'default_dining_minutes', models.PositiveSmallIntegerField(default=90, help_text='SAMPLE: 90 minutes')),
        migrations.AddField('restaurantsettings', 'maximum_party_size', models.PositiveSmallIntegerField(default=12, help_text='SAMPLE: 12 guests')),
        migrations.AddField('restaurantsettings', 'booking_window_days', models.PositiveSmallIntegerField(default=30, help_text='SAMPLE: 30 days')),
        migrations.AddField('restaurantsettings', 'minimum_lead_minutes', models.PositiveSmallIntegerField(default=60, help_text='SAMPLE: 60 minutes')),
        migrations.AddField('restaurantsettings', 'cancellation_cutoff_hours', models.PositiveSmallIntegerField(default=4, help_text='SAMPLE: 4 hours')),
        migrations.CreateModel(
            name='OpeningHours',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('weekday', models.PositiveSmallIntegerField(choices=[(0, 'Monday'), (1, 'Tuesday'), (2, 'Wednesday'), (3, 'Thursday'), (4, 'Friday'), (5, 'Saturday'), (6, 'Sunday')], unique=True)),
                ('is_closed', models.BooleanField(default=True, help_text='SAMPLE: closed until configured')),
                ('opens_at', models.TimeField(default='17:00')),
                ('closes_at', models.TimeField(default='23:00')),
            ],
            options={'ordering': ('weekday',), 'verbose_name_plural': 'opening hours'},
        ),
    ]
