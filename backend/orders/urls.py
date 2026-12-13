from django.urls import path

from . import views
from .dashboard import DashboardView

app_name = 'orders'

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path('admin/', views.AdminOrderListView.as_view(), name='admin-list'),
    path('admin/<int:pk>/', views.AdminOrderDetailView.as_view(), name='admin-detail'),
    path('kitchen/', views.KitchenOrderListView.as_view(), name='kitchen-list'),
    path('', views.OrderListCreateView.as_view(), name='list'),
    path('quote/', views.QuoteView.as_view(), name='quote'),
    path('<int:pk>/', views.OrderDetailView.as_view(), name='detail'),
    path('<int:pk>/status/', views.OrderStatusView.as_view(), name='status'),
    path('<int:pk>/cancel/', views.OrderCancelView.as_view(), name='cancel'),
]
