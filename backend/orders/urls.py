from django.urls import path

from . import views

app_name = 'orders'

urlpatterns = [
    path('', views.OrderListCreateView.as_view(), name='list'),
    path('quote/', views.QuoteView.as_view(), name='quote'),
    path('<int:pk>/', views.OrderDetailView.as_view(), name='detail'),
    path('<int:pk>/status/', views.OrderStatusView.as_view(), name='status'),
    path('<int:pk>/cancel/', views.OrderCancelView.as_view(), name='cancel'),
]
