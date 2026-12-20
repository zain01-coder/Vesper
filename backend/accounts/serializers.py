from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Address

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'role', 'email_verified')
        read_only_fields = fields


class RegisterSerializer(serializers.ModelSerializer):
    """
    Public sign-up. `role` is deliberately not a field here, so anything the
    client sends for it is ignored and the model default (customer) applies.
    """

    password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'first_name', 'last_name')
        read_only_fields = ('id',)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value

    def validate_username(self, value):
        # Browsers autofill saved logins (usually an email) into username fields.
        # A username shaped like an email is almost always that mistake.
        if '@' in value:
            raise serializers.ValidationError('Use a username, not an email address.')
        return value

    def validate(self, attrs):
        candidate = User(**{k: v for k, v in attrs.items() if k != 'password'})
        try:
            validate_password(attrs['password'], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(role=User.Role.CUSTOMER, **validated_data)


class VersionedTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['token_version'] = user.token_version
        return token


class VersionedTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        try:
            refresh = RefreshToken(attrs['refresh'])
        except TokenError as exc:
            raise InvalidToken('Token is invalid or expired') from exc

        user_id = refresh.get('user_id')
        user = User.objects.filter(pk=user_id, is_active=True).only('token_version').first()
        if user is None or refresh.get('token_version', 0) != user.token_version:
            raise InvalidToken('Session is no longer valid. Please sign in again.')

        return super().validate(attrs)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_new_password(self, value):
        user = self.context.get('user')
        if user is None:
            return value
        try:
            validate_password(value, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value


class EmailVerificationConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()

class AddressSerializer(serializers.ModelSerializer):
    """
    A user's saved address. The owner is always the signed-in user (set in the
    view), never a field. A user's first address becomes their default, and
    making one the default clears the flag on the others.
    """

    class Meta:
        model = Address
        fields = ('id', 'label', 'line1', 'area', 'city', 'phone', 'delivery_notes', 'is_default')
        read_only_fields = ('id',)

    @transaction.atomic
    def create(self, validated_data):
        user = validated_data['user']
        others = Address.objects.filter(user=user)
        if not others.exists():
            validated_data['is_default'] = True
        elif validated_data.get('is_default'):
            others.update(is_default=False)
        return super().create(validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        make_default = validated_data.get('is_default')
        if make_default:
            Address.objects.filter(user=instance.user).exclude(pk=instance.pk).update(
                is_default=False
            )
        elif make_default is False and instance.is_default:
            # A user with addresses always has a default: choose another one to change it.
            validated_data['is_default'] = True
        return super().update(instance, validated_data)
