from rest_framework.routers import DefaultRouter

from . import views

app_name = 'menu'

router = DefaultRouter()
router.register('categories', views.CategoryViewSet, basename='category')
router.register('items', views.MenuItemViewSet, basename='item')

urlpatterns = router.urls
