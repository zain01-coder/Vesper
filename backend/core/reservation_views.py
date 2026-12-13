from datetime import time

from django.db import transaction
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny

from accounts.permissions import IsAdmin, IsManagerOrAdmin
from .models import OpeningHours, RestaurantSettings
from .serializers import BookingRulesSerializer, PublicRestaurantSettingsSerializer, RestaurantSettingsSerializer


class BookingRulesView(APIView):
    """Staff can read the booking schedule; only admins may change it."""

    def get_permissions(self):
        permission = IsManagerOrAdmin if self.request.method == 'GET' else IsAdmin
        return [permission()]

    def get(self, request):
        settings = RestaurantSettings.load()
        saved = {row.weekday: row for row in OpeningHours.objects.all()}
        hours = [
            {
                'weekday': day,
                'weekday_label': dict(OpeningHours.WEEKDAYS)[day],
                'is_closed': saved[day].is_closed if day in saved else False,
                'opens_at': saved[day].opens_at if day in saved else time(17, 0),
                'closes_at': saved[day].closes_at if day in saved else time(23, 0),
            }
            for day in range(7)
        ]
        data = {field: getattr(settings, field) for field in (
            'booking_slot_minutes', 'default_dining_minutes', 'maximum_party_size',
            'booking_window_days', 'minimum_lead_minutes', 'cancellation_cutoff_hours',
            'require_verified_email_to_order',
        )}
        data['opening_hours'] = hours
        return Response(BookingRulesSerializer(data).data)

    @transaction.atomic
    def put(self, request):
        serializer = BookingRulesSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data.copy()
        hours = data.pop('opening_hours')
        settings = RestaurantSettings.load()
        for name, value in data.items():
            setattr(settings, name, value)
        settings.save()
        for row in hours:
            values = {key: row[key] for key in ('is_closed', 'opens_at', 'closes_at')}
            OpeningHours.objects.update_or_create(weekday=row['weekday'], defaults=values)
        return self.get(request)


class RestaurantSettingsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        settings = RestaurantSettings.load()
        serializer = PublicRestaurantSettingsSerializer if not request.user.is_authenticated or request.user.role != 'admin' else RestaurantSettingsSerializer
        return Response(serializer(settings).data)

    def put(self, request):
        from accounts.permissions import IsAdmin
        permission = IsAdmin()
        if not permission.has_permission(request, self):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied()
        settings = RestaurantSettings.load()
        serializer = RestaurantSettingsSerializer(settings, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
