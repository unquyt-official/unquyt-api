"""
Alerts for the Superadmin (stored in AdminAlert, emailed when email is set up)
and in-app notifications for gym owners.
"""
import html
import logging
import os

import requests
from django.conf import settings
from django.core.mail import send_mail
from django.db import IntegrityError, transaction

from ..models import AdminAlert, Notification, Profile, utcnow
from . import platform

log = logging.getLogger("torq")


def superadmin_emails() -> list[str]:
    extra = platform.get("alerts").get("emails") or []
    env = [e.strip() for e in os.environ.get("ALERT_EMAIL_TO", "").split(",") if e.strip()]
    admins = list(Profile.objects.filter(role="PLATFORM_ADMIN", is_active=True).exclude(email=None).values_list("email", flat=True))
    return sorted({*extra, *env, *admins})


def send_email(to: list[str], subject: str, text: str) -> bool:
    """SMTP if configured, else Resend if RESEND_API_KEY is set. Returns False when not sent."""
    if not to:
        return False
    sender = os.environ.get("EMAIL_FROM", "Torq <alerts@torq.app>")
    try:
        if settings.EMAIL_HOST:
            send_mail(subject, text, sender, to, fail_silently=False)
            return True
        key = os.environ.get("RESEND_API_KEY", "")
        if key:
            r = requests.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {key}"},
                json={"from": sender, "to": to, "subject": subject,
                      "html": f"<div style='font-family:sans-serif'>{html.escape(text).replace(chr(10), '<br>')}</div>"},
                timeout=8,
            )
            if r.status_code < 300:
                return True
            log.warning("Resend failed %s: %s", r.status_code, r.text[:200])
    except Exception as e:  # email must never break the request that raised the alert
        log.warning("alert email failed: %s", e)
    return False


def raise_alert(key: str, kind: str, title: str, body: str = "", severity: str = "info", gym_id=None) -> bool:
    """Create the alert once (by key) and email the Superadmin. Returns True if new."""
    try:
        with transaction.atomic():
            alert = AdminAlert.objects.create(key=key, kind=kind, title=title, body=body or None, severity=severity, gym_id=gym_id)
    except IntegrityError:
        return False
    app = os.environ.get("APP_URL", "").rstrip("/")
    link = f"\n\nOpen: {app}/superadmin/alerts" if app else ""
    if send_email(superadmin_emails(), f"[Torq] {title}", f"{body}{link}"):
        AdminAlert.objects.filter(id=alert.id).update(emailed_at=utcnow())
    return True


def notify_owners(gym_id, title: str, body: str, key: str, href: str = "/owner/billing"):
    for owner in Profile.objects.filter(gym_id=gym_id, role="OWNER", is_active=True):
        try:
            with transaction.atomic():
                Notification.objects.create(gym_id=gym_id, recipient_id=owner.id, kind="billing", title=title, body=body, href=href, key=key)
        except IntegrityError:
            pass  # already told
