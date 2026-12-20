from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError

from menu.models import MenuItem


class Command(BaseCommand):
    help = (
        'Upload menu item images from the local media folder to Cloudinary '
        '(under settings.MEDIA_FOLDER) and repoint the database rows. Safe to re-run.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show what would happen.')

    def handle(self, *args, **options):
        if not settings.USE_CLOUDINARY:
            raise CommandError('Cloudinary is not configured (CLOUDINARY_* variables missing).')

        folder = settings.MEDIA_FOLDER
        dry = options['dry_run']
        uploaded = skipped = missing = 0

        for item in MenuItem.objects.exclude(image='').exclude(image__isnull=True):
            old_name = item.image.name
            if folder in old_name:
                skipped += 1
                continue
            local = Path(settings.MEDIA_ROOT) / old_name
            if not local.is_file():
                missing += 1
                self.stderr.write(f'MISSING  {item.name}: {local}')
                continue
            new_name = f'{folder}{old_name}'
            if dry:
                self.stdout.write(f'WOULD UPLOAD  {item.name}: {old_name} -> {new_name}')
                continue
            with local.open('rb') as handle:
                saved = item.image.storage.save(new_name, File(handle, name=new_name))
            # Bypass MenuItem.save(), which would delete the "old" file; update the column only.
            MenuItem.objects.filter(pk=item.pk).update(image=saved)
            uploaded += 1
            self.stdout.write(f'UPLOADED  {item.name}: {saved}')

        self.stdout.write(
            self.style.SUCCESS(f'Done. uploaded={uploaded} already_done={skipped} missing={missing}')
        )
