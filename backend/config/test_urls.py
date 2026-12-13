"""URL routes needed by the SQLite-compatible application test suites."""
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/menu/', include('menu.urls')),
    path('api/orders/', include('orders.urls')),
    path('api/settings/', include('core.urls')),
    path('api/reports/', include('orders.report_urls')),
]
