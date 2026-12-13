from rest_framework import serializers

from .models import OpeningHours
from .models import RestaurantSettings
from accounts.models import phone_validator


class OpeningHoursRuleSerializer(serializers.Serializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6)
    weekday_label = serializers.SerializerMethodField()
    is_closed = serializers.BooleanField()
    opens_at = serializers.TimeField(format='%H:%M', input_formats=['%H:%M'])
    closes_at = serializers.TimeField(format='%H:%M', input_formats=['%H:%M'])

    def get_weekday_label(self, value):
        return dict(OpeningHours.WEEKDAYS)[value['weekday']]


class BookingRulesSerializer(serializers.Serializer):
    booking_slot_minutes = serializers.IntegerField(min_value=5, max_value=480)
    default_dining_minutes = serializers.IntegerField(min_value=15, max_value=480)
    maximum_party_size = serializers.IntegerField(min_value=1, max_value=100)
    booking_window_days = serializers.IntegerField(min_value=1, max_value=365)
    minimum_lead_minutes = serializers.IntegerField(min_value=0, max_value=10080)
    cancellation_cutoff_hours = serializers.IntegerField(min_value=0, max_value=168)
    require_verified_email_to_order = serializers.BooleanField()
    opening_hours = OpeningHoursRuleSerializer(many=True, min_length=7, max_length=7)

    def validate_opening_hours(self, rows):
        if {row['weekday'] for row in rows} != set(range(7)):
            raise serializers.ValidationError('Provide exactly one row for each weekday, Monday through Sunday.')
        for row in rows:
            if not row['is_closed'] and row['opens_at'] == row['closes_at']:
                raise serializers.ValidationError({row['weekday']: {'closes_at': ['Opening and closing times cannot be identical.']}})
        return rows


class PublicRestaurantSettingsSerializer(serializers.ModelSerializer):
    opening_hours = serializers.SerializerMethodField()

    def get_opening_hours(self, instance):
        saved = {row.weekday: row for row in OpeningHours.objects.all()}
        return [
            {
                'weekday': day,
                'weekday_label': dict(OpeningHours.WEEKDAYS)[day],
                'is_closed': saved[day].is_closed if day in saved else False,
                'opens_at': saved[day].opens_at.strftime('%H:%M') if day in saved else '17:00',
                'closes_at': saved[day].closes_at.strftime('%H:%M') if day in saved else '23:00',
            }
            for day in range(7)
        ]

    class Meta:
        model = RestaurantSettings
        fields = ('restaurant_name', 'is_accepting_orders', 'delivery_fee', 'free_delivery_threshold', 'tax_rate', 'contact_phone', 'opening_hours')


class RestaurantSettingsSerializer(serializers.ModelSerializer):
    target_prep_minutes = serializers.IntegerField(min_value=1, max_value=240)
    contact_phone = serializers.CharField(max_length=24, validators=[phone_validator])
    class Meta:
        model = RestaurantSettings
        fields = ('restaurant_name', 'tax_rate', 'delivery_fee', 'free_delivery_threshold', 'is_accepting_orders',
                  'auto_confirm_orders', 'target_prep_minutes', 'contact_phone')

