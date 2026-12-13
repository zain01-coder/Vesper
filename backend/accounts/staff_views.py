from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as PasswordValidationError
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role, StaffAuditEvent
from accounts.permissions import IsAdmin

User = get_user_model()


class StaffView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        qs = User.objects.exclude(role=Role.CUSTOMER).order_by('username')
        p = request.query_params
        if p.get('role'): qs = qs.filter(role=p['role'])
        if p.get('active') in ('true', 'false'): qs = qs.filter(is_active=p['active'] == 'true')
        if p.get('search'): qs = qs.filter(username__icontains=p['search']) | qs.filter(email__icontains=p['search'])
        return Response({'results': list(qs.values('id', 'username', 'email', 'role', 'is_active'))})

    def post(self, request):
        role = request.data.get('role')
        if role not in (Role.KITCHEN, Role.MANAGER):
            raise ValidationError({'role': ['New staff roles must be kitchen or manager.']})
        username, email, password = request.data.get('username', '').strip(), request.data.get('email', '').strip().lower(), request.data.get('password', '')
        if not username or not email or not password:
            raise ValidationError('Username, email and password are required.')
        if User.objects.filter(username__iexact=username).exists():
            raise ValidationError({'username': ['This username is already in use.']})
        if User.objects.filter(email__iexact=email).exists():
            raise ValidationError({'email': ['This email address is already in use.']})
        user = User(username=username, email=email)
        try: validate_password(password, user)
        except PasswordValidationError as exc: raise ValidationError({'password': exc.messages})
        user.set_password(password); user.role = role; user.save()
        return Response({'id': user.id, 'username': user.username, 'email': user.email, 'role': user.role, 'is_active': user.is_active}, status=201)


class StaffDetailView(APIView):
    permission_classes = [IsAdmin]

    @transaction.atomic
    def patch(self, request, pk):
        target = User.objects.select_for_update().filter(pk=pk).first()
        if target is None: from django.http import Http404; raise Http404
        changes = {}
        active_admin_ids = list(User.objects.select_for_update().filter(role=Role.ADMIN, is_active=True).values_list('pk', flat=True))
        if 'role' in request.data:
            role = request.data['role']
            if role not in Role.values: raise ValidationError({'role': ['Choose a defined role.']})
            if target.pk == request.user.pk: raise PermissionDenied('You cannot change your own role.')
            if target.role == Role.ADMIN and role != Role.ADMIN and target.is_active and len(active_admin_ids) == 1:
                raise PermissionDenied('The last active admin cannot be demoted.')
            if role != target.role: changes['role'] = (target.role, role)
        if 'is_active' in request.data:
            active = request.data['is_active']
            if not isinstance(active, bool): raise ValidationError({'is_active': ['Must be true or false.']})
            if target.pk == request.user.pk and not active: raise PermissionDenied('You cannot deactivate yourself.')
            if target.role == Role.ADMIN and target.is_active and not active and len(active_admin_ids) == 1:
                raise PermissionDenied('The last active admin cannot be deactivated.')
            if active != target.is_active: changes['is_active'] = (target.is_active, active)
        for field, (before, after) in changes.items():
            setattr(target, field, after)
            StaffAuditEvent.objects.create(actor=request.user, target=target, field=field, from_value=str(before), to_value=str(after))
        if changes: target.save(update_fields=list(changes))
        return Response({'id': target.id, 'username': target.username, 'email': target.email, 'role': target.role, 'is_active': target.is_active})
