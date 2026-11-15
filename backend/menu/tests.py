from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, MenuItem

User = get_user_model()

PASSWORD = 'vesper-Test-pass-91'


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


class SeedCommandTests(APITestCase):
    def test_seed_is_idempotent_and_matches_sample_prices(self):
        call_command('seed_menu', verbosity=0)
        call_command('seed_menu', verbosity=0)
        self.assertEqual(MenuItem.objects.count(), 8)
        self.assertEqual(MenuItem.objects.get(name='Chicken Karahi').price, Decimal('1650.00'))
        self.assertFalse(MenuItem.objects.get(name='Malai Boti').is_available)
        self.assertEqual(MenuItem.objects.filter(is_available=False).count(), 1)
