from django.urls import path
from . import views

app_name = 'reservations'
urlpatterns = [
    path('availability/', views.AvailabilityView.as_view(), name='availability'),
    path('', views.CustomerReservationListCreateView.as_view(), name='list-create'),
    path('<int:pk>/', views.CustomerReservationDetailView.as_view(), name='detail'),
    path('<int:pk>/cancel/', views.CustomerReservationCancelView.as_view(), name='cancel'),
    path('staff/day/', views.StaffReservationListView.as_view(), name='staff-day'),
    path('staff/phone/', views.StaffPhoneReservationView.as_view(), name='staff-phone'),
    path('staff/<int:pk>/status/', views.StaffReservationStatusView.as_view(), name='staff-status'),
    path('staff/<int:pk>/table/', views.StaffReservationTableView.as_view(), name='staff-table'),
    path('staff/<int:pk>/table-options/', views.StaffTableOptionsView.as_view(), name='staff-table-options'),
    path('tables/', views.TableListCreateView.as_view(), name='tables'),
    path('tables/<int:pk>/', views.TableDetailView.as_view(), name='table-detail'),
]
