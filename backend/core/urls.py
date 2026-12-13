from django.urls import path

from .reservation_views import BookingRulesView, RestaurantSettingsView

app_name = 'core'
urlpatterns = [
    path('', RestaurantSettingsView.as_view(), name='restaurant-settings'),
    path('booking-rules/', BookingRulesView.as_view(), name='booking-rules'),
]
