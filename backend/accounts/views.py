from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.template.loader import render_to_string
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from rest_framework import generics, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .email import send_verification_email
from .models import Address
from .serializers import (
    AddressSerializer,
    EmailVerificationConfirmSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
    VersionedTokenObtainPairSerializer,
    VersionedTokenRefreshSerializer,
)
from .tokens import email_verification_token

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    """Create a customer account. The role can never be chosen by the client."""

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        send_verification_email(user)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class EmailVerificationConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @transaction.atomic
    def post(self, request):
        serializer = EmailVerificationConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user_id = force_str(urlsafe_base64_decode(serializer.validated_data['uid']))
            user = User.objects.select_for_update().get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise ValidationError({'non_field_errors': ['This verification link is invalid or has expired.']})

        if not email_verification_token.check_token(user, serializer.validated_data['token']):
            raise ValidationError({'non_field_errors': ['This verification link is invalid or has expired.']})

        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=('email_verified',))
        return Response({'detail': 'Your VESPER email address is verified.'})


class EmailVerificationResendView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'email_verification'

    def post(self, request):
        send_verification_email(request.user)
        return Response({'detail': 'If your address is unverified, a verification email will be sent.'})


class LoginView(TokenObtainPairView):
    serializer_class = VersionedTokenObtainPairSerializer
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'


class RefreshView(TokenRefreshView):
    serializer_class = VersionedTokenRefreshSerializer
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            try:
                uid = urlsafe_base64_encode(force_bytes(user.pk))
                token = default_token_generator.make_token(user)
                reset_url = (
                    f"{settings.FRONTEND_URL.rstrip('/')}/reset-password"
                    f"?uid={uid}&token={token}"
                )
                context = {
                    'user': user,
                    'reset_url': reset_url,
                    'timeout_minutes': max(1, settings.PASSWORD_RESET_TIMEOUT // 60),
                }
                text_body = render_to_string('accounts/emails/password_reset.txt', context)
                html_body = render_to_string('accounts/emails/password_reset.html', context)
                send_mail(
                    subject='Reset your VESPER password',
                    message=text_body,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    html_message=html_body,
                    fail_silently=True,
                )
            except Exception:
                # The public response must not reveal whether the address exists or mail failed.
                pass
        return Response(
            {'detail': 'If an account exists for that email, password reset instructions will be sent.'},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @transaction.atomic
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user_id = force_str(urlsafe_base64_decode(serializer.validated_data['uid']))
            user = User.objects.select_for_update().get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise ValidationError({'non_field_errors': ['This password reset link is invalid or has expired.']})

        token = serializer.validated_data['token']
        if not default_token_generator.check_token(user, token):
            raise ValidationError({'non_field_errors': ['This password reset link is invalid or has expired.']})

        password_serializer = PasswordResetConfirmSerializer(
            data={
                'uid': serializer.validated_data['uid'],
                'token': token,
                'new_password': serializer.validated_data['new_password'],
            },
            context={'user': user},
        )
        password_serializer.is_valid(raise_exception=True)
        user.set_password(password_serializer.validated_data['new_password'])
        user.token_version += 1
        user.save(update_fields=('password', 'token_version'))
        return Response({'detail': 'Your password has been reset. You can now sign in.'})


class MeView(APIView):
    """The signed-in user's own account, including the server-assigned role."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

class AddressViewSet(viewsets.ModelViewSet):
    """
    The signed-in user's saved addresses. Every query is scoped to the owner,
    so another user's address is a 404, never a 403.
    """

    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @transaction.atomic
    def perform_destroy(self, instance):
        was_default = instance.is_default
        instance.delete()
        if was_default:
            replacement = self.get_queryset().first()
            if replacement:
                replacement.is_default = True
                replacement.save(update_fields=['is_default', 'updated_at'])
