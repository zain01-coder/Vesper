from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

app_name = 'menu'

router = DefaultRouter()
router.register('categories', views.CategoryViewSet, basename='category')
router.register('items', views.MenuItemViewSet, basename='item')

urlpatterns = [
    path('items/<int:pk>/image/', views.ItemImageView.as_view(), name='item-image'),
    path('display-order/', views.DisplayOrderView.as_view(), name='display-order'),
    *router.urls,
]
