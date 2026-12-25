"""Torq API settings. Everything comes from environment variables (.env locally)."""
import os
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")  # share the Next.js app's .env when run locally


def env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


AUTH_JWT_SECRET = env("AUTH_JWT_SECRET")
PINCODE_API_URL = env("PINCODE_API_URL")  # default: India Post (api.postalpincode.in)
INTERNAL_API_KEY = env("INTERNAL_API_KEY")
SECRET_KEY = env("DJANGO_SECRET_KEY") or AUTH_JWT_SECRET or "dev-only-not-secret"
DEBUG = env("DJANGO_DEBUG") == "1"
ALLOWED_HOSTS = [h for h in env("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,.vercel.app").split(",") if h]

INSTALLED_APPS = ["core"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "torq_api.urls"
WSGI_APPLICATION = "torq_api.wsgi.application"
APPEND_SLASH = False


def _db_from_url(url: str) -> dict:
    """Postgres from DATABASE_URL. Drops Prisma-only params (pgbouncer, connection_limit)."""
    if not url:
        return {"ENGINE": "django.db.backends.postgresql", "NAME": "torq"}
    u = urlparse(url)
    query = {k: v for k, v in parse_qsl(u.query) if k not in ("pgbouncer", "connection_limit", "schema")}
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": (u.path or "/postgres").lstrip("/"),
        "USER": unquote(u.username or ""),
        "PASSWORD": unquote(u.password or ""),
        "HOST": u.hostname or "",
        "PORT": str(u.port or 5432),
        "CONN_MAX_AGE": 0,  # serverless: no persistent connections
        # Transaction pooler (pgbouncer/Supavisor): no server-side cursors or prepared statements.
        "DISABLE_SERVER_SIDE_CURSORS": True,
        "OPTIONS": {"prepare_threshold": None, **query},
    }


DATABASES = {"default": _db_from_url(env("API_DATABASE_URL") or env("DATABASE_URL"))}

# Prisma stores UTC in "timestamp without time zone": use naive UTC everywhere.
USE_TZ = False
TIME_ZONE = "UTC"
USE_I18N = False

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.BCryptPasswordHasher",  # logins imported from Supabase
]

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
SECURE_CONTENT_TYPE_NOSNIFF = True

# Email (alerts). SMTP if EMAIL_HOST is set (e.g. Gmail app password), else Resend if
# RESEND_API_KEY is set, else alerts are only stored in the Superadmin inbox.
EMAIL_HOST = env("EMAIL_HOST")
EMAIL_PORT = int(env("EMAIL_PORT", "587") or 587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD")
EMAIL_USE_TLS = env("EMAIL_USE_TLS", "1") == "1"
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST else "django.core.mail.backends.locmem.EmailBackend"
)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {"django.request": {"level": "ERROR"}},
}
