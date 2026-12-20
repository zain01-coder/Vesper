import re
from html import unescape
from datetime import datetime, timedelta
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.test import APITestCase

from .models import Address
from .permissions import IsAdmin, IsCustomer, IsKitchen, IsManager, IsManagerOrAdmin
from .tokens import email_verification_token

User = get_user_model()

PASSWORD = 'vesper-Test-pass-91'


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class RegistrationTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset auth throttle counters between tests
        mail.outbox.clear()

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
        self.assertFalse(User.objects.get(username='ayesha').email_verified)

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

    def test_register_rejects_email_shaped_username(self):
        response = self.client.post(
            reverse('accounts:register'), self.payload(username='someone@example.com')
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', response.data['error']['fields'])
        self.assertFalse(User.objects.filter(username='someone@example.com').exists())


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_URL='http://localhost:5173',
)
class EmailVerificationTests(APITestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.user = User.objects.create_user('verify-me', 'verify@example.com', PASSWORD)

    def login(self):
        response = self.client.post(reverse('accounts:login'), {'username': self.user.username, 'password': PASSWORD})
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {response.data["access"]}')

    def link_from_email(self):
        html = mail.outbox[-1].alternatives[0][0]
        match = re.search(r'href="([^"]+)"', html)
        self.assertIsNotNone(match)
        url = urlsplit(unescape(match.group(1)))
        self.assertEqual(url.path, '/verify-email')
        query = parse_qs(url.query)
        return query['uid'][0], query['token'][0]

    def confirm(self, uid, token):
        return self.client.post(reverse('accounts:email-verification-confirm'), {'uid': uid, 'token': token})

    def test_confirm_marks_email_verified_and_token_is_single_use(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = email_verification_token.make_token(self.user)
        self.assertEqual(self.confirm(uid, token).status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.email_verified)
        self.assertEqual(self.confirm(uid, token).status_code, status.HTTP_400_BAD_REQUEST)

    def test_expired_token_is_rejected(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = email_verification_token.make_token(self.user)
        with patch.object(email_verification_token, '_now', return_value=datetime.now() + timedelta(seconds=1801)):
            response = self.confirm(uid, token)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_resend_requires_auth_sends_only_for_unverified_and_is_generic(self):
        url = reverse('accounts:email-verification-resend')
        self.assertEqual(self.client.post(url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.login()
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['verify@example.com'])
        self.user.email_verified = True
        self.user.save(update_fields=('email_verified',))
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)

    def test_resend_is_rate_limited(self):
        self.login()
        rates = dict(settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'])
        rates['email_verification'] = '2/hour'
        with patch.object(ScopedRateThrottle, 'THROTTLE_RATES', rates):
            self.assertEqual(self.client.post(reverse('accounts:email-verification-resend')).status_code, 200)
            self.assertEqual(self.client.post(reverse('accounts:email-verification-resend')).status_code, 200)
            response = self.client.post(reverse('accounts:email-verification-resend'))
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_registration_sends_a_verification_link(self):
        response = self.client.post(reverse('accounts:register'), {'username': 'new-verify', 'email': 'new@example.com', 'password': PASSWORD})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data['email_verified'])
        self.assertEqual(len(mail.outbox), 1)
        uid, token = self.link_from_email()
        self.assertEqual(uid, urlsafe_base64_encode(force_bytes(User.objects.get(username='new-verify').pk)))
        verified = self.confirm(uid, token)
        self.assertEqual(verified.status_code, status.HTTP_200_OK)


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


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_URL='http://localhost:5173',
)
class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.user = User.objects.create_user('sana', 'sana@example.com', PASSWORD)

    def request_reset(self, email=None):
        return self.client.post(
            reverse('accounts:password-reset-request'),
            {'email': email or self.user.email},
        )

    def link_from_email(self):
        html = mail.outbox[-1].alternatives[0][0]
        match = re.search(r'href="([^"]+)"', html)
        self.assertIsNotNone(match)
        url = urlsplit(unescape(match.group(1)))
        self.assertEqual(url.scheme + '://' + url.netloc, 'http://localhost:5173')
        self.assertEqual(url.path, '/reset-password')
        query = parse_qs(url.query)
        return query['uid'][0], query['token'][0]

    def confirm(self, uid, token, password='Different-Strong-pass-62'):
        return self.client.post(
            reverse('accounts:password-reset-confirm'),
            {'uid': uid, 'token': token, 'new_password': password},
        )

    def test_known_and_unknown_email_get_the_same_generic_response(self):
        known = self.request_reset()
        unknown = self.request_reset('nobody@example.com')
        self.assertEqual(known.status_code, status.HTTP_200_OK)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['sana@example.com'])

    def test_reset_email_has_plain_text_and_working_html_link(self):
        self.request_reset()
        message = mail.outbox[0]
        self.assertIn('VESPER', message.body)
        self.assertEqual(len(message.alternatives), 1)
        uid, token = self.link_from_email()
        response = self.confirm(uid, token)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        login = self.client.post(
            reverse('accounts:login'),
            {'username': self.user.username, 'password': 'Different-Strong-pass-62'},
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_expired_reset_token_is_rejected(self):
        self.request_reset()
        uid, token = self.link_from_email()
        with override_settings(PASSWORD_RESET_TIMEOUT=1800):
            expired_time = datetime.now() + timedelta(seconds=1801)
            with patch.object(default_token_generator, '_now', return_value=expired_time):
                response = self.confirm(uid, token)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('expired', response.data['error']['message'])

    def test_reset_token_can_only_be_used_once(self):
        self.request_reset()
        uid, token = self.link_from_email()
        self.assertEqual(self.confirm(uid, token).status_code, status.HTTP_200_OK)
        replay = self.confirm(uid, token)
        self.assertEqual(replay.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_validators_are_applied(self):
        self.request_reset()
        uid, token = self.link_from_email()
        response = self.confirm(uid, token, password='123')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('new_password', response.data['error']['fields'])

    def test_password_reset_invalidates_existing_access_and_refresh_tokens(self):
        pair = self.client.post(
            reverse('accounts:login'),
            {'username': self.user.username, 'password': PASSWORD},
        )
        self.assertEqual(pair.status_code, status.HTTP_200_OK)
        old_access, old_refresh = pair.data['access'], pair.data['refresh']
        self.request_reset()
        uid, token = self.link_from_email()
        self.assertEqual(self.confirm(uid, token).status_code, status.HTTP_200_OK)

        refreshed = self.client.post(reverse('accounts:token-refresh'), {'refresh': old_refresh})
        self.assertEqual(refreshed.status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {old_access}')
        me = self.client.get(reverse('accounts:me'))
        self.assertEqual(me.status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials()
        old_login = self.client.post(
            reverse('accounts:login'),
            {'username': self.user.username, 'password': PASSWORD},
        )
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_reset_request_is_rate_limited(self):
        rates = dict(settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'])
        rates['password_reset'] = '2/hour'
        with patch.object(ScopedRateThrottle, 'THROTTLE_RATES', rates):
            self.assertEqual(self.request_reset().status_code, status.HTTP_200_OK)
            self.assertEqual(self.request_reset('missing@example.com').status_code, status.HTTP_200_OK)
            limited = self.request_reset()
        self.assertEqual(limited.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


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

class StaffManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user('staff-admin', 'staff-admin@example.test', PASSWORD, role='admin')
        self.manager = User.objects.create_user('staff-manager', 'staff-manager@example.test', PASSWORD, role='manager')
        self.kitchen = User.objects.create_user('staff-kitchen', 'staff-kitchen@example.test', PASSWORD, role='kitchen')
        self.client.force_authenticate(self.admin)

    def test_create_staff_filter_search_and_defined_roles(self):
        url = reverse('accounts:staff')
        created = self.client.post(url, {'username':'cook-new','email':'cook-new@example.test','password':'Kitchen-test-Password-1!','role':'kitchen'}, format='json')
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        self.assertEqual(created.data['role'], 'kitchen')
        self.assertEqual(self.client.get(url, {'role':'kitchen','search':'cook-new'}).data['results'][0]['id'], created.data['id'])
        rejected = self.client.post(url, {'username':'bad-role','email':'bad-role@example.test','password':'Kitchen-test-Password-1!','role':'customer'}, format='json')
        self.assertEqual(rejected.status_code, status.HTTP_400_BAD_REQUEST)

    def test_self_change_manager_denial_and_audit_trail(self):
        url = reverse('accounts:staff-detail', args=[self.admin.id])
        self.assertEqual(self.client.patch(url, {'role':'manager'}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.patch(url, {'is_active':False}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(reverse('accounts:staff')).status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(self.admin)
        kitchen_url = reverse('accounts:staff-detail', args=[self.kitchen.id])
        changed = self.client.patch(kitchen_url, {'role':'manager'}, format='json')
        self.assertEqual(changed.status_code, status.HTTP_200_OK)
        deactivated = self.client.patch(kitchen_url, {'is_active':False}, format='json')
        self.assertEqual(deactivated.status_code, status.HTTP_200_OK)
        from .models import StaffAuditEvent
        entries = list(StaffAuditEvent.objects.filter(target=self.kitchen).order_by('created_at'))
        self.assertEqual([entry.field for entry in entries], ['role','is_active'])
        self.assertTrue(all(entry.actor_id == self.admin.id for entry in entries))

    def test_deactivated_access_and_refresh_tokens_are_rejected(self):
        login = self.client.post(reverse('accounts:login'), {'username':self.kitchen.username,'password':PASSWORD}, format='json')
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        access, refresh = login.data['access'], login.data['refresh']
        changed = self.client.patch(reverse('accounts:staff-detail', args=[self.kitchen.id]), {'is_active':False}, format='json')
        self.assertEqual(changed.status_code, status.HTTP_200_OK)
        self.client.force_authenticate(None)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.get(reverse('accounts:me')).status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials()
        self.assertEqual(self.client.post(reverse('accounts:token-refresh'), {'refresh':refresh}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)
