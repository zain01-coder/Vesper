from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Address
from .permissions import IsAdmin, IsCustomer, IsKitchen, IsManager, IsManagerOrAdmin

User = get_user_model()

PASSWORD = 'vesper-Test-pass-91'


class RegistrationTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset auth throttle counters between tests

    def payload(self, **overrides):
        data = {'username': 'ayesha', 'email': 'ayesha@example.com', 'password': PASSWORD}
        data.update(overrides)
        return data

    def test_register_creates_customer(self):
        response = self.client.post(reverse('accounts:register'), self.payload())
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['role'], 'customer')
        self.assertNotIn('password', response.data)
        self.assertEqual(User.objects.get(username='ayesha').role, 'customer')

    def test_register_cannot_set_role(self):
        for role in ('admin', 'manager', 'kitchen'):
            with self.subTest(role=role):
                response = self.client.post(
                    reverse('accounts:register'),
                    self.payload(
                        username=f'user-{role}',
                        email=f'{role}@example.com',
                        role=role,
                        is_staff=True,
                        is_superuser=True,
                    ),
                )
                self.assertEqual(response.status_code, status.HTTP_201_CREATED)
                user = User.objects.get(username=f'user-{role}')
                self.assertEqual(user.role, 'customer')
                self.assertFalse(user.is_staff)
                self.assertFalse(user.is_superuser)

    def test_register_rejects_weak_password_with_consistent_error_shape(self):
        response = self.client.post(reverse('accounts:register'), self.payload(password='123'))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['error']['code'], 'validation_error')
        self.assertIn('password', response.data['error']['fields'])

    def test_register_rejects_duplicate_email(self):
        User.objects.create_user('first', 'ayesha@example.com', PASSWORD)
        response = self.client.post(
            reverse('accounts:register'), self.payload(email='Ayesha@Example.com')
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data['error']['fields'])


class AuthFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user('bilal', 'bilal@example.com', PASSWORD)

    def test_login_refresh_and_me(self):
        login = self.client.post(
            reverse('accounts:login'), {'username': 'bilal', 'password': PASSWORD}
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn('access', login.data)
        self.assertIn('refresh', login.data)

        refresh = self.client.post(
            reverse('accounts:token-refresh'), {'refresh': login.data['refresh']}
        )
        self.assertEqual(refresh.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh.data)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.data["access"]}')
        me = self.client.get(reverse('accounts:me'))
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data['username'], 'bilal')
        self.assertEqual(me.data['role'], 'customer')

    def test_login_with_wrong_password_fails(self):
        response = self.client.post(
            reverse('accounts:login'), {'username': 'bilal', 'password': 'wrong'}
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn('error', response.data)

    def test_me_requires_authentication(self):
        response = self.client.get(reverse('accounts:me'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class RolePermissionTests(APITestCase):
    def test_each_permission_allows_only_its_roles(self):
        expected = {
            IsCustomer: {'customer'},
            IsKitchen: {'kitchen'},
            IsManager: {'manager'},
            IsAdmin: {'admin'},
            IsManagerOrAdmin: {'manager', 'admin'},
        }

        class FakeRequest:
            method = 'POST'

            def __init__(self, user):
                self.user = user

        users = {
            role: User.objects.create_user(role, f'{role}@example.com', PASSWORD, role=role)
            for role in ('customer', 'kitchen', 'manager', 'admin')
        }
        for permission, allowed in expected.items():
            for role, user in users.items():
                with self.subTest(permission=permission.__name__, role=role):
                    self.assertEqual(
                        permission().has_permission(FakeRequest(user), None), role in allowed
                    )

    def test_superuser_gets_admin_role(self):
        user = User.objects.create_superuser('root', 'root@example.com', PASSWORD)
        self.assertEqual(user.role, 'admin')

class AddressTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.ayesha = User.objects.create_user('ayesha', 'ayesha@example.com', PASSWORD)
        cls.bilal = User.objects.create_user('bilal', 'bilal@example.com', PASSWORD)

    def setUp(self):
        self.client.force_authenticate(self.ayesha)

    def payload(self, **overrides):
        data = {
            'label': 'Home',
            'line1': '12-B Main Boulevard',
            'area': 'Gulberg III',
            'phone': '0300 1234567',
            'delivery_notes': 'Black gate.',
        }
        data.update(overrides)
        return data

    def create(self, **overrides):
        return self.client.post(reverse('accounts:address-list'), self.payload(**overrides))

    def test_create_defaults_city_and_makes_first_address_default(self):
        response = self.create()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['city'], 'Lahore')
        self.assertTrue(response.data['is_default'])
        second = self.create(label='Office')
        self.assertFalse(second.data['is_default'])

    def test_owner_cannot_be_set_from_the_client(self):
        response = self.create(user=self.bilal.id)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Address.objects.get(pk=response.data['id']).user, self.ayesha)

    def test_addresses_are_scoped_to_their_owner(self):
        address_id = self.create().data['id']
        url = reverse('accounts:address-detail', args=[address_id])

        self.client.force_authenticate(self.bilal)
        self.assertEqual(self.client.get(reverse('accounts:address-list')).data['count'], 0)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.patch(url, {'label': 'Mine now'}).status_code, status.HTTP_404_NOT_FOUND
        )
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Address.objects.filter(pk=address_id, label='Home').exists())

    def test_update_and_delete_own_address(self):
        address_id = self.create().data['id']
        url = reverse('accounts:address-detail', args=[address_id])
        updated = self.client.patch(url, {'area': 'DHA Phase 5'})
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        self.assertEqual(updated.data['area'], 'DHA Phase 5')
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Address.objects.exists())

    def test_setting_a_default_clears_the_previous_one(self):
        first = self.create().data['id']
        second = self.create(label='Office').data['id']
        response = self.client.patch(
            reverse('accounts:address-detail', args=[second]), {'is_default': True}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            list(Address.objects.filter(is_default=True).values_list('id', flat=True)), [second]
        )
        # Deleting the default promotes another address.
        self.client.delete(reverse('accounts:address-detail', args=[second]))
        self.assertTrue(Address.objects.get(pk=first).is_default)

    def test_invalid_phone_and_missing_fields_are_rejected(self):
        response = self.create(phone='call me', line1='')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('phone', response.data['error']['fields'])
        self.assertIn('line1', response.data['error']['fields'])

    def test_addresses_require_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(
            self.client.get(reverse('accounts:address-list')).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
