"""
Create demo staff accounts for development. REFUSES TO RUN when DEBUG is False.

Passwords are documented here so other developers can use them:
    kitchen_demo / Kitchen1Demo!
    manager_demo / Manager1Demo!
    admin_demo   / Admin1Demo!
    customer_demo / Customer1Demo!

These are SAMPLE accounts. Do not use these passwords in any deployed system.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

User = get_user_model()

DEMO_USERS = [
    {
        'username': 'kitchen_demo',
        'email': 'kitchen@demo.vesper',
        'password': 'Kitchen1Demo!',
        'role': 'kitchen',
    },
    {
        'username': 'manager_demo',
        'email': 'manager@demo.vesper',
        'password': 'Manager1Demo!',
        'role': 'manager',
    },
    {
        'username': 'admin_demo',
        'email': 'admin@demo.vesper',
        'password': 'Admin1Demo!',
        'role': 'admin',
    },
    {
        'username': 'customer_demo',
        'email': 'customer@demo.vesper',
        'password': 'Customer1Demo!',
        'role': 'customer',
    },
]


class Command(BaseCommand):
    help = (
        'Create demo staff accounts for development. '
        'Refuses to run when DEBUG is False.'
    )

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError(
                'This command only runs in development (DEBUG=True). '
                'It creates accounts with known passwords and must never run in production.'
            )

        for entry in DEMO_USERS:
            user, created = User.objects.get_or_create(
                username=entry['username'],
                defaults={
                    'email': entry['email'],
                    'role': entry['role'],
                },
            )
            if created:
                user.set_password(entry['password'])
                user.save(update_fields=['password'])
                self.stdout.write(
                    self.style.SUCCESS(
                        f'Created {entry["role"]} user: {entry["username"]} '
                        f'(password: {entry["password"]})'
                    )
                )
            else:
                self.stdout.write(f'Already exists: {entry["username"]}')

        self.stdout.write(self.style.SUCCESS('Demo users ready.'))
        self.stdout.write(self.style.WARNING(
            'DEPLOYMENT: delete every demo account, including admin@admin.com, before deployment.'
        ))
