from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.http import Http404
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsCustomer, IsManagerOrAdmin
from core.models import RestaurantSettings
from . import services
from .models import ACTIVE_STATUSES, Reservation, ReservationStatus, Table
from .serializers import (AvailabilityQuerySerializer, PhoneReservationCreateSerializer,
                          ReassignTableSerializer, ReservationCreateSerializer,
                          ReservationSerializer, StatusInputSerializer, TableSerializer)

KARACHI = ZoneInfo('Asia/Karachi')


class IsCustomerOrReservationStaff(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role in ('customer', 'manager', 'admin'))


def customer_reservations(user):
    return Reservation.objects.filter(user=user).select_related('table').prefetch_related('events')


class AvailabilityView(APIView):
    permission_classes = [IsCustomerOrReservationStaff]

    def get(self, request):
        query = AvailabilityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        slots = services.availability(data['date'], data['party_size'], data.get('duration_minutes'))
        return Response({'date': data['date'], 'party_size': data['party_size'], 'timezone': 'Asia/Karachi',
                         'slots': [slot.isoformat() for slot in slots]})


class CustomerReservationListCreateView(generics.ListAPIView):
    permission_classes = [IsCustomer]
    serializer_class = ReservationSerializer

    def get_queryset(self):
        return customer_reservations(self.request.user)

    def post(self, request):
        serializer = ReservationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data.copy()
        start = data.pop('starts_at')
        reservation = services.create_reservation(user=request.user, start=start, **data)
        return Response(ReservationSerializer(reservation, context={'request': request}).data, status=status.HTTP_201_CREATED)


class CustomerReservationDetailView(APIView):
    permission_classes = [IsCustomer]

    def get_object(self, request, pk):
        obj = customer_reservations(request.user).filter(pk=pk).first()
        if obj is None:
            raise Http404
        return obj

    def get(self, request, pk):
        return Response(ReservationSerializer(self.get_object(request, pk), context={'request': request}).data)


class CustomerReservationCancelView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, pk):
        reservation = customer_reservations(request.user).filter(pk=pk).first()
        if reservation is None:
            raise Http404
        cutoff = RestaurantSettings.load().cancellation_cutoff_hours
        if reservation.status not in (ReservationStatus.REQUESTED, ReservationStatus.CONFIRMED):
            raise ValidationError({'status': ['This reservation can no longer be cancelled.']})
        if timezone.now() >= reservation.starts_at - timedelta(hours=cutoff):
            raise ValidationError({'detail': ['The cancellation cut-off has passed. Please contact the restaurant.']})
        services.change_status(reservation.pk, ReservationStatus.CANCELLED, request.user)
        reservation.refresh_from_db()
        return Response(ReservationSerializer(reservation, context={'request': request}).data)


class StaffReservationListView(generics.ListAPIView):
    permission_classes = [IsManagerOrAdmin]
    serializer_class = ReservationSerializer

    def get_queryset(self):
        raw_day = self.request.query_params.get('date')
        try:
            day = datetime.strptime(raw_day, '%Y-%m-%d').date() if raw_day else timezone.localtime(timezone.now(), KARACHI).date()
        except ValueError:
            raise ValidationError({'date': ['Use YYYY-MM-DD.']})
        start = datetime.combine(day, time.min, KARACHI)
        end = start + timedelta(days=1)
        qs = Reservation.objects.filter(starts_at__lt=end, ends_at__gt=start).select_related('table', 'user')
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        if self.request.query_params.get('table'):
            qs = qs.filter(table_id=self.request.query_params['table'])
        return qs


class StaffPhoneReservationView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def post(self, request):
        serializer = PhoneReservationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data.copy()
        user = data.pop('user', None)
        start = data.pop('starts_at')
        reservation = services.create_reservation(user=user, start=start, **data)
        return Response(ReservationSerializer(reservation).data, status=status.HTTP_201_CREATED)


class StaffReservationStatusView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def post(self, request, pk):
        serializer = StatusInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not Reservation.objects.filter(pk=pk).exists():
            raise Http404
        reservation = services.change_status(pk, serializer.validated_data['status'], request.user)
        return Response(ReservationSerializer(reservation).data)


class StaffReservationTableView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def post(self, request, pk):
        serializer = ReassignTableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not Reservation.objects.filter(pk=pk).exists():
            raise Http404
        reservation = services.reassign_table(pk, serializer.validated_data['table'], request.user)
        return Response(ReservationSerializer(reservation).data)


class StaffTableOptionsView(APIView):
    permission_classes = [IsManagerOrAdmin]

    def get(self, request, pk):
        reservation = Reservation.objects.filter(pk=pk).first()
        if reservation is None:
            raise Http404
        tables = Table.objects.filter(is_active=True, capacity__gte=reservation.party_size).order_by('capacity', 'label', 'id')
        result = []
        for table in tables:
            conflicts = list(Reservation.objects.filter(
                table=table, status__in=ACTIVE_STATUSES,
                starts_at__lt=reservation.ends_at, ends_at__gt=reservation.starts_at,
            ).exclude(pk=reservation.pk).order_by('starts_at').values('id', 'starts_at', 'party_size', 'status'))
            result.append({
                'id': table.id, 'label': table.label, 'capacity': table.capacity,
                'is_current': table.pk == reservation.table_id,
                'available': not conflicts,
                'conflicts': conflicts,
            })
        return Response(result)


class TableListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManagerOrAdmin]
    queryset = Table.objects.all()
    serializer_class = TableSerializer


class TableDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManagerOrAdmin]
    queryset = Table.objects.all()
    serializer_class = TableSerializer

    def perform_destroy(self, instance):
        services.deactivate_table(instance.pk)

    @transaction.atomic
    def perform_update(self, serializer):
        instance = serializer.instance
        new_capacity = serializer.validated_data.get('capacity', instance.capacity)
        deactivating = serializer.validated_data.get('is_active') is False and instance.is_active
        if deactivating:
            services.deactivate_table(instance.pk, future_plan=self.request.data.get('future_plan'))
        if new_capacity < instance.capacity and instance.reservations.filter(
                starts_at__gte=timezone.now(), status__in=ACTIVE_STATUSES, party_size__gt=new_capacity).exists():
            raise ValidationError({'capacity': ['Capacity cannot be reduced below future reservations.']})
        serializer.save()
