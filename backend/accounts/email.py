from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .tokens import email_verification_token


def send_verification_email(user):
    if user.email_verified or not user.is_active:
        return False

    try:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = email_verification_token.make_token(user)
        verification_url = (
            f"{settings.FRONTEND_URL.rstrip('/')}/verify-email"
            f"?uid={uid}&token={token}"
        )
        context = {
            'user': user,
            'verification_url': verification_url,
            'timeout_minutes': max(1, settings.PASSWORD_RESET_TIMEOUT // 60),
        }
        text_body = render_to_string('accounts/emails/email_verification.txt', context)
        html_body = render_to_string('accounts/emails/email_verification.html', context)
        send_mail(
            subject='Verify your VESPER email address',
            message=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_body,
            fail_silently=True,
        )
    except Exception:
        return False
    return True
