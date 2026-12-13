from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views
from .staff_views import StaffView, StaffDetailView

app_name = 'accounts'

router = DefaultRouter()
router.register('addresses', views.AddressViewSet, basename='address')

urlpatterns = [
    path('staff/', StaffView.as_view(), name='staff'),
    path('staff/<int:pk>/', StaffDetailView.as_view(), name='staff-detail'),
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.LoginView.as_view(), name='login'),
    path('token/refresh/', views.RefreshView.as_view(), name='token-refresh'),
    path('password-reset/', views.PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password-reset/confirm/', views.PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    path('email-verification/confirm/', views.EmailVerificationConfirmView.as_view(), name='email-verification-confirm'),
    path('email-verification/resend/', views.EmailVerificationResendView.as_view(), name='email-verification-resend'),
    path('me/', views.MeView.as_view(), name='me'),
    *router.urls,
]
