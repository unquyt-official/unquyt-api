"""Create (or reset) the Torq Superadmin login:  python manage.py createsuperadmin you@example.com"""
import getpass

from django.core.management.base import BaseCommand, CommandError

from core.models import AuthUser, Profile
from core.services import accounts


class Command(BaseCommand):
    help = "Create or reset the Superadmin login. Prompts for the password (never pass it on the command line)."

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("--name", default="Torq Superadmin")

    def handle(self, email, name, **_):
        email = email.strip().lower()
        pw = getpass.getpass("Password (min 8 chars): ")
        if pw != getpass.getpass("Again: "):
            raise CommandError("Passwords don't match.")
        user = AuthUser.objects.filter(email=email).first()
        if user:
            accounts.set_password(user, pw)
        else:
            user = accounts.create_login(email, pw)
        p = Profile.objects.filter(user_id=user.id).first()
        if p and p.role != "PLATFORM_ADMIN":
            raise CommandError(f"{email} is already a {p.role} at a gym. Use a different email for Superadmin.")
        if not p:
            Profile.objects.create(user_id=user.id, gym_id=None, role="PLATFORM_ADMIN", full_name=name, email=email)
        self.stdout.write(self.style.SUCCESS(f"Superadmin ready: {email}. Sign in at /login."))
