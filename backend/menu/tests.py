import io
import os
import shutil
import tempfile
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, MenuItem

User = get_user_model()

PASSWORD = 'vesper-Test-pass-91'

# Use a temp directory for media during tests so nothing leaks into the real media folder.
TEST_MEDIA_ROOT = tempfile.mkdtemp(prefix='vesper_test_media_')


def _make_image(format='JPEG', size=(200, 200), content_type='image/jpeg'):
    """Create a valid in-memory image file."""
    buf = io.BytesIO()
    img = Image.new('RGB', size, color='red')
    img.save(buf, format=format)
    buf.seek(0)
    buf.name = f'test.{format.lower()}'
    buf.content_type = content_type
    return buf


def _make_text_file(name='fake.jpg'):
    """Create a text file disguised as a JPEG (should be rejected)."""
    buf = io.BytesIO(b'This is not an image at all.')
    buf.name = name
    buf.content_type = 'image/jpeg'
    return buf


def _make_oversized_image():
    """Create a >5 MB JPEG."""
    buf = io.BytesIO()
    # 4000x4000 BMP is large enough to exceed 5 MB when raw, but we write a
    # JPEG and pad it. Use a moderate-size image and pad the buffer.
    img = Image.new('RGB', (100, 100), color='blue')
    img.save(buf, format='JPEG')
    # Pad to 6 MB
    buf.write(b'\x00' * (6 * 1024 * 1024))
    buf.seek(0)
    buf.name = 'big.jpg'
    buf.content_type = 'image/jpeg'
    return buf


@override_settings(MEDIA_ROOT=TEST_MEDIA_ROOT)
class MenuTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User.objects.create_user('customer', 'c@example.com', PASSWORD)
        cls.kitchen = User.objects.create_user(
            'kitchen', 'k@example.com', PASSWORD, role='kitchen'
        )
        cls.manager = User.objects.create_user(
            'manager', 'm@example.com', PASSWORD, role='manager'
        )
        cls.admin = User.objects.create_user('admin', 'a@example.com', PASSWORD, role='admin')
        cls.grill = Category.objects.create(name='Grill', slug='grill', display_order=1)
        cls.sides = Category.objects.create(name='Sides', slug='sides', display_order=2)
        cls.kebab = MenuItem.objects.create(
            category=cls.grill, name='Seekh Kebab Platter', price=Decimal('1450.00')
        )
        cls.boti = MenuItem.objects.create(
            category=cls.grill,
            name='Malai Boti',
            price=Decimal('1350.00'),
            is_available=False,
            display_order=2,
        )

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    def new_item(self, **overrides):
        data = {
            'name': 'Masala Fries',
            'description': 'Fries with chaat masala.',
            'price': '450.00',
            'category': self.sides.id,
            'tags': ['vegan', 'spicy'],
        }
        data.update(overrides)
        return data


class MenuReadTests(MenuTestCase):
    def test_anonymous_can_list_and_retrieve(self):
        listing = self.client.get(reverse('menu:item-list'))
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        detail = self.client.get(reverse('menu:item-detail', args=[self.kebab.id]))
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertEqual(detail.data['price'], '1450.00')
        self.assertEqual(detail.data['category_slug'], 'grill')
        categories = self.client.get(reverse('menu:category-list'))
        self.assertEqual(categories.status_code, status.HTTP_200_OK)
        self.assertEqual(categories.data['count'], 2)

    def test_unavailable_items_are_returned_but_flagged(self):
        response = self.client.get(reverse('menu:item-list'))
        by_name = {item['name']: item for item in response.data['results']}
        self.assertIn('Malai Boti', by_name)
        self.assertIs(by_name['Malai Boti']['is_available'], False)
        self.assertIs(by_name['Seekh Kebab Platter']['is_available'], True)

    def test_list_is_paginated(self):
        MenuItem.objects.bulk_create(
            MenuItem(category=self.sides, name=f'Side {n}', price=Decimal('100.00'))
            for n in range(30)
        )
        first = self.client.get(reverse('menu:item-list'))
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(first.data['count'], 32)
        self.assertEqual(len(first.data['results']), 20)
        self.assertIsNotNone(first.data['next'])
        self.assertIsNone(first.data['previous'])

        second = self.client.get(first.data['next'])
        self.assertEqual(len(second.data['results']), 12)
        self.assertIsNone(second.data['next'])

    def test_filter_by_category_slug(self):
        MenuItem.objects.create(category=self.sides, name='Masala Fries', price=Decimal('450'))
        response = self.client.get(reverse('menu:item-list'), {'category': 'sides'})
        self.assertEqual([i['name'] for i in response.data['results']], ['Masala Fries'])

    def test_image_url_is_null_when_no_image(self):
        response = self.client.get(reverse('menu:item-detail', args=[self.kebab.id]))
        self.assertIsNone(response.data['image_url'])

    def test_image_url_is_absolute_when_present(self):
        self.client.force_authenticate(self.manager)
        image = _make_image()
        self.client.post(
            reverse('menu:item-image', args=[self.kebab.id]),
            {'image': image},
            format='multipart',
        )
        self.client.force_authenticate(None)
        response = self.client.get(reverse('menu:item-detail', args=[self.kebab.id]))
        self.assertIsNotNone(response.data['image_url'])
        self.assertTrue(response.data['image_url'].startswith('http'))
        self.assertIn('/media/menu_images/', response.data['image_url'])


class MenuWriteTests(MenuTestCase):
    def test_anonymous_cannot_create(self):
        response = self.client.post(reverse('menu:item-list'), self.new_item(), format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_customers_and_kitchen_cannot_write(self):
        for user in (self.customer, self.kitchen):
            with self.subTest(role=user.role):
                self.client.force_authenticate(user)
                create = self.client.post(
                    reverse('menu:item-list'), self.new_item(), format='json'
                )
                self.assertEqual(create.status_code, status.HTTP_403_FORBIDDEN)
                self.assertEqual(create.data['error']['code'], 'permission_denied')
                detail = reverse('menu:item-detail', args=[self.kebab.id])
                self.assertEqual(
                    self.client.patch(detail, {'price': '1.00'}, format='json').status_code,
                    status.HTTP_403_FORBIDDEN,
                )
                self.assertEqual(
                    self.client.delete(detail).status_code, status.HTTP_403_FORBIDDEN
                )
                category = self.client.post(
                    reverse('menu:category-list'), {'name': 'X', 'slug': 'x'}, format='json'
                )
                self.assertEqual(category.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(MenuItem.objects.filter(name='Masala Fries').exists())
        self.kebab.refresh_from_db()
        self.assertEqual(self.kebab.price, Decimal('1450.00'))

    def test_customer_sending_a_role_is_still_refused(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            reverse('menu:item-list'), self.new_item(role='manager'), format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_managers_and_admins_can_create_update_delete(self):
        for user in (self.manager, self.admin):
            with self.subTest(role=user.role):
                self.client.force_authenticate(user)
                create = self.client.post(
                    reverse('menu:item-list'),
                    self.new_item(name=f'Fries by {user.role}'),
                    format='json',
                )
                self.assertEqual(create.status_code, status.HTTP_201_CREATED)
                self.assertEqual(create.data['price'], '450.00')
                detail = reverse('menu:item-detail', args=[create.data['id']])
                update = self.client.patch(detail, {'is_available': False}, format='json')
                self.assertEqual(update.status_code, status.HTTP_200_OK)
                self.assertIs(update.data['is_available'], False)
                self.assertEqual(
                    self.client.delete(detail).status_code, status.HTTP_204_NO_CONTENT
                )

    def test_validation_rejects_bad_price_and_tags(self):
        self.client.force_authenticate(self.manager)
        negative = self.client.post(
            reverse('menu:item-list'), self.new_item(price='-5'), format='json'
        )
        self.assertEqual(negative.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('price', negative.data['error']['fields'])
        bad_tag = self.client.post(
            reverse('menu:item-list'), self.new_item(tags=['delicious']), format='json'
        )
        self.assertEqual(bad_tag.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('tags', bad_tag.data['error']['fields'])

    def test_category_with_items_cannot_be_deleted(self):
        self.client.force_authenticate(self.manager)
        response = self.client.delete(reverse('menu:category-detail', args=[self.grill.id]))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Category.objects.filter(id=self.grill.id).exists())

    def test_toggle_availability(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-toggle-availability', args=[self.kebab.id])
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIs(response.data['is_available'], False)
        # Toggle back
        response = self.client.post(url)
        self.assertIs(response.data['is_available'], True)

    def test_display_order_update(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            reverse('menu:display-order') + '?type=item',
            [
                {'id': self.kebab.id, 'display_order': 10},
                {'id': self.boti.id, 'display_order': 5},
            ],
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.kebab.refresh_from_db()
        self.boti.refresh_from_db()
        self.assertEqual(self.kebab.display_order, 10)
        self.assertEqual(self.boti.display_order, 5)


class ImageUploadTests(MenuTestCase):
    def test_customers_and_kitchen_cannot_upload(self):
        url = reverse('menu:item-image', args=[self.kebab.id])
        for user in (self.customer, self.kitchen):
            with self.subTest(role=user.role):
                self.client.force_authenticate(user)
                image = _make_image()
                response = self.client.post(url, {'image': image}, format='multipart')
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_managers_and_admins_can_upload(self):
        for user in (self.manager, self.admin):
            with self.subTest(role=user.role):
                self.client.force_authenticate(user)
                image = _make_image()
                url = reverse('menu:item-image', args=[self.kebab.id])
                response = self.client.post(url, {'image': image}, format='multipart')
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIsNotNone(response.data['image_url'])
                self.assertTrue(response.data['image_url'].startswith('http'))

    def test_oversized_file_rejected(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])
        image = _make_oversized_image()
        response = self.client.post(url, {'image': image}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_wrong_type_rejected(self):
        """A BMP is not in the allowed list."""
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])
        bmp = io.BytesIO()
        Image.new('RGB', (100, 100)).save(bmp, format='BMP')
        bmp.seek(0)
        bmp.name = 'test.bmp'
        response = self.client.post(url, {'image': bmp}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_non_image_disguised_as_jpg_rejected(self):
        """A text file renamed to .jpg is rejected by content inspection."""
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])
        fake = _make_text_file('definitely_not_food.jpg')
        response = self.client.post(url, {'image': fake}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_replacing_image_removes_old_file(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])

        # Upload first image
        image1 = _make_image()
        self.client.post(url, {'image': image1}, format='multipart')
        self.kebab.refresh_from_db()
        old_path = self.kebab.image.path

        # Upload replacement
        image2 = _make_image()
        self.client.post(url, {'image': image2}, format='multipart')
        self.kebab.refresh_from_db()
        new_path = self.kebab.image.path

        self.assertNotEqual(old_path, new_path)
        self.assertFalse(os.path.exists(old_path), 'Old image file should be deleted.')
        self.assertTrue(os.path.exists(new_path), 'New image file should exist.')

    def test_remove_image(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])

        # Upload
        image = _make_image()
        self.client.post(url, {'image': image}, format='multipart')
        self.kebab.refresh_from_db()
        old_path = self.kebab.image.path
        self.assertTrue(os.path.exists(old_path))

        # Remove
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data['image_url'])
        self.assertFalse(os.path.exists(old_path), 'File should be deleted after removal.')

    def test_png_accepted(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])
        image = _make_image(format='PNG')
        response = self.client.post(url, {'image': image}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_webp_accepted(self):
        self.client.force_authenticate(self.manager)
        url = reverse('menu:item-image', args=[self.kebab.id])
        image = _make_image(format='WEBP')
        response = self.client.post(url, {'image': image}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class SeedCommandTests(APITestCase):
    def test_seed_is_idempotent_and_matches_sample_prices(self):
        call_command('seed_menu', verbosity=0)
        call_command('seed_menu', verbosity=0)
        self.assertEqual(MenuItem.objects.count(), 8)
        self.assertEqual(MenuItem.objects.get(name='Chicken Karahi').price, Decimal('1650.00'))
        self.assertFalse(MenuItem.objects.get(name='Malai Boti').is_available)
        self.assertEqual(MenuItem.objects.filter(is_available=False).count(), 1)


class SeedDemoUsersTests(APITestCase):
    @override_settings(DEBUG=True)
    def test_creates_demo_users(self):
        call_command('seed_demo_users', verbosity=0)
        self.assertTrue(User.objects.filter(username='kitchen_demo', role='kitchen').exists())
        self.assertTrue(User.objects.filter(username='manager_demo', role='manager').exists())
        self.assertTrue(User.objects.filter(username='admin_demo', role='admin').exists())
        self.assertTrue(User.objects.filter(username='customer_demo', role='customer').exists())

    @override_settings(DEBUG=True)
    def test_idempotent(self):
        call_command('seed_demo_users', verbosity=0)
        call_command('seed_demo_users', verbosity=0)
        self.assertEqual(User.objects.filter(username='manager_demo').count(), 1)

    @override_settings(DEBUG=False)
    def test_refuses_in_production(self):
        from django.core.management.base import CommandError

        with self.assertRaises(CommandError):
            call_command('seed_demo_users', verbosity=0)
