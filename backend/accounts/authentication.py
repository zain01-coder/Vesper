from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed


class VersionedJWTAuthentication(JWTAuthentication):
    """Reject access tokens minted before the account's latest password reset."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if validated_token.get('token_version', 0) != user.token_version:
            raise AuthenticationFailed('Session is no longer valid. Please sign in again.')
        return user
