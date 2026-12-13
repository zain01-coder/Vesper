"""Local SQLite settings for the test suites that do not exercise PostgreSQL-only reservations."""
import os

from .settings import *  # noqa: F403

INSTALLED_APPS = [app for app in INSTALLED_APPS if app != 'reservations']  # noqa: F405
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': os.environ.get('VESPER_TEST_DB', str(BASE_DIR / 'test.sqlite3')),  # noqa: F405
    }
}
ROOT_URLCONF = 'config.test_urls'
ALLOWED_HOSTS = ['testserver', 'localhost', '127.0.0.1']
CORS_ALLOWED_ORIGINS = [*CORS_ALLOWED_ORIGINS, 'http://127.0.0.1:5174']  # noqa: F405
