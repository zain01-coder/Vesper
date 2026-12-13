from django.contrib.auth import get_user_model
from rest_framework import serializers
from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_naive
from accounts.models import phone_validator

from .models import Reservation, ReservationStatus, Table

User = get_user_model()


class AvailabilityQuerySerializer(serializers.Serializer):
    date = serializers.DateField()
    party_size = serializers.IntegerField(min_value=1)
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, required=False)


class AwareDateTimeField(serializers.DateTimeField):
    def to_internal_value(self, value):
        parsed = value if hasattr(value, 'tzinfo') else parse_datetime(value) if isinstance(value, str) else None
        if parsed is None or is_naive(parsed):
            raise serializers.ValidationError('Include a timezone offset; reservation times use Asia/Karachi.')
        return super().to_internal_value(value)


class ReservationCreateSerializer(serializers.Serializer):
    starts_at = AwareDateTimeField()
    party_size = serializers.IntegerField(min_value=1)
    duration_minutes = serializers.IntegerField(min_value=15, max_value=480, required=False)
    contact_phone = serializers.CharField(max_length=20, validators=[phone_validator])
    contact_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default='')
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class PhoneReservationCreateSerializer(ReservationCreateSerializer):
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False, allow_null=True)


class TableSerializer(serializers.ModelSerializer):
    future_reservations = serializers.SerializerMethodField()

    class Meta:
        model = Table
        fields = ('id', 'label', 'capacity', 'is_active', 'future_reservations')
        read_only_fields = ('id', 'future_reservations')

    def get_future_reservations(self, table):
        from django.utils import timezone
        from .models import ACTIVE_STATUSES
        return [
            {'id': row.id, 'starts_at': row.starts_at, 'party_size': row.party_size, 'status': row.status,
             'status_label': row.get_status_display()}
            for row in table.reservations.filter(starts_at__gte=timezone.now(), status__in=ACTIVE_STATUSES)
            .order_by('starts_at')
        ]


class ReservationSerializer(serializers.ModelSerializer):
    table_label = serializers.CharField(source='table.label', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    can_cancel = serializers.SerializerMethodField()
    allowed_next_statuses = serializers.SerializerMethodField()

    class Meta:
        model = Reservation
        fields = ('id', 'user', 'table', 'table_label', 'party_size', 'starts_at', 'ends_at', 'status', 'status_label', 'contact_name', 'contact_phone', 'notes', 'created_at', 'can_cancel', 'allowed_next_statuses')
        read_only_fields = fields

    def get_can_cancel(self, reservation):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated or request.user.id != reservation.user_id:
            return False
        from core.models import RestaurantSettings
        from django.utils import timezone
        from datetime import timedelta
        cutoff = RestaurantSettings.load().cancellation_cutoff_hours
        return reservation.status in ('requested', 'confirmed') and timezone.now() < reservation.starts_at - timedelta(hours=cutoff)

    def get_allowed_next_statuses(self, reservation):
        from .services import TRANSITIONS
        return [status for status, _ in ReservationStatus.choices if status in TRANSITIONS[reservation.status]]


class StatusInputSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ReservationStatus.choices)


class ReassignTableSerializer(serializers.Serializer):
    table = serializers.IntegerField(min_value=1)
