"""Logins and gym signup (with business checks and duplicate-trial detection)."""
import re
import secrets
import unicodedata
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, transaction
from django.db.models import Q

from ..http import ApiError
from ..models import AuthUser, Gym, Profile, SaasPayment, utcnow
from . import alerts, limits, platform, validation as v

DUMMY_HASH = make_password("torq-timing-equaliser")


def authenticate(email: str, password: str, ip: str = "") -> AuthUser | None:
    user = AuthUser.objects.filter(email=(email or "").strip().lower()).first()
    if not user:
        check_password(password or "", DUMMY_HASH)  # same timing whether or not the email exists
        return None

    def upgrade(raw):  # bcrypt (from Supabase) -> PBKDF2 on first good login
        AuthUser.objects.filter(id=user.id).update(password_hash=make_password(raw), updated_at=utcnow())

    if not check_password(password or "", user.password_hash, setter=upgrade):
        return None
    AuthUser.objects.filter(id=user.id).update(last_login_at=utcnow(), last_login_ip=(ip or None))
    return user


def validate_password(pw: str) -> None:
    if len(pw or "") < 8:
        raise ApiError(400, "Password must be at least 8 characters.", {"password": ["At least 8 characters."]})


def create_login(email: str, password: str) -> AuthUser:
    validate_password(password)
    try:
        with transaction.atomic():
            return AuthUser.objects.create(email=email.strip().lower(), password_hash=make_password(password))
    except IntegrityError:
        raise ApiError(409, "This email already has a Torq login (maybe at another gym). Use a different email.", code="email_taken")


def set_password(user: AuthUser, password: str, sign_out_everywhere: bool = True) -> AuthUser:
    validate_password(password)
    user.password_hash = make_password(password)
    if sign_out_everywhere:
        user.token_version += 1
    user.updated_at = utcnow()
    user.save(update_fields=["password_hash", "token_version", "updated_at"])
    return user


def temporary_password() -> str:
    letters = "abcdefghjkmnpqrstuvwxyz"
    return f"torq-{secrets.randbelow(9000) + 1000}-{secrets.choice(letters)}{secrets.choice(letters)}"


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = re.sub(r"[^a-z0-9\s-]", "", s).strip()
    return re.sub(r"[\s-]+", "-", s)[:40].rstrip("-")


def unique_slug(name: str) -> str:
    base = slugify(name) or "gym"
    slug = base
    for _ in range(6):
        if not Gym.objects.filter(slug=slug).exists():
            return slug
        slug = f"{base}-{secrets.token_hex(2)}"
    return f"{base}-{secrets.token_hex(4)}"


def _ever_paid(gym: Gym) -> bool:
    return gym.sub_status in ("ACTIVE", "PAST_DUE") or SaasPayment.objects.filter(gym_id=gym.id).exists()


def find_duplicates(signals: dict) -> list[tuple[Gym, list[str], bool]]:
    """Existing gyms sharing signals with a new signup: (gym, matched signals, strong match)."""
    strong = {"owner_email_norm": "owner email", "phone_norm": "phone number", "pan": "PAN (from GSTIN)"}
    weak = {"address_key": "address", "signup_ip_hash": "signup network"}
    q = Q()
    for f in {**strong, **weak}:
        if signals.get(f):
            q |= Q(**{f: signals[f]})
    if not q:
        return []
    out = []
    for g in Gym.objects.filter(q, is_demo=False)[:20]:
        hits = [label for f, label in {**strong, **weak}.items() if signals.get(f) and getattr(g, f) == signals[f]]
        out.append((g, hits, any(signals.get(f) and getattr(g, f) == signals[f] for f in strong)))
    return out


def register_gym(data: dict, ip: str) -> tuple[AuthUser, Gym, str | None]:
    f = {k: (str(data.get(k) or "").strip()) for k in ("gymName", "city", "address", "pincode", "fullName", "phone", "email", "password", "gstin", "ref")}
    errors = {}
    if len(f["gymName"]) < 2:
        errors["gymName"] = ["Gym name is too short."]
    if len(f["fullName"]) < 2:
        errors["fullName"] = ["Please enter your name."]
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", f["email"]):
        errors["email"] = ["Enter a valid email."]
    phone = v.norm_phone(f["phone"])
    if not phone or not re.fullmatch(r"[6-9]\d{9}", phone):
        errors["phone"] = ["Enter a valid 10-digit Indian mobile number."]
    if len(f["address"]) < 8:
        errors["address"] = ["Enter the gym's street address."]
    if len(f["password"]) < 8:
        errors["password"] = ["Password must be at least 8 characters."]
    pin = v.lookup_pincode(f["pincode"])
    if not pin.ok:
        errors["pincode"] = [pin.error]
    elif f["city"] and not v.city_matches(f["city"], pin):
        errors["city"] = [f"Pincode {pin.pincode} is in {pin.district}, {pin.state}. Check the city or pincode."]
    gst = None
    if f["gstin"]:
        gst = v.check_gstin(f["gstin"], pin.state if pin.verified and pin.ok else None)
        if not gst.ok:
            errors["gstin"] = [gst.error]
    if errors:
        raise ApiError(400, "Please fix the highlighted fields.", errors)

    email = f["email"].lower()
    if AuthUser.objects.filter(email=email).exists():
        raise ApiError(409, "An account with this email already exists. Please log in.", {"email": ["Already registered."]})

    cfg = platform.get("signup")
    signals = {"owner_email_norm": v.norm_email(email), "phone_norm": phone, "pan": gst.pan if gst else None,
               "address_key": v.address_key(f["address"], pin.pincode), "signup_ip_hash": v.ip_hash(ip)}
    dups = find_duplicates(signals)
    used_trial = [(g, hits) for g, hits, strong in dups if strong and not _ever_paid(g) and limits.entitlements(g, with_usage=False)["locked"]]
    block = bool(used_trial) and cfg.get("blockDuplicateTrials", True)

    referrer = Gym.objects.filter(slug=f["ref"], is_demo=False).first() if f["ref"] else None
    if referrer and dups and any(g.id == referrer.id for g, _, strong in dups if strong):
        referrer = None  # referring yourself doesn't count
    trial_days = int(cfg.get("referredTrialDays", 30) if referrer else cfg.get("trialDays", 14))
    now = utcnow()
    notes = "; ".join(f"{g.name} ({g.slug}): {', '.join(h)}" for g, h, _ in dups) or None

    with transaction.atomic():
        user = create_login(email, f["password"])
        gym = Gym.objects.create(
            name=f["gymName"][:80], slug=unique_slug(f"{f['gymName']} {f['city']}".strip()), city=f["city"][:60] or (pin.district or None),
            address=f["address"][:200], phone=f["phone"][:20], pincode=pin.pincode or None, state=pin.state or None,
            address_check=("UNVERIFIED" if not pin.verified else "VERIFIED"),
            gstin=gst.gstin if gst else None, gst_verified=bool(gst and gst.ok),
            trial_ends_at=now if block else now + timedelta(days=trial_days),
            referred_by_id=referrer.id if referrer and not block else None,
            risk_status="BLOCKED" if block else ("FLAGGED" if dups else "OK"), risk_notes=notes, **signals,
        )
        Profile.objects.create(user_id=user.id, gym_id=gym.id, role="OWNER", full_name=f["fullName"][:80], email=email, phone=f["phone"][:20])

    notice = None
    if block:
        notice = ("We found an earlier Torq account with the same details whose free trial has ended, "
                  "so this account starts without a trial. Choose a plan on the Billing page to continue.")
        alerts.raise_alert(f"dup-blocked:{gym.id}", "duplicate_signup", f"Trial refused: {gym.name} looks like a repeat signup",
                           f"Matched: {notes}. Their trial was not started. Review in Superadmin and grant a trial if it's genuine.", "warning", gym.id)
    elif dups:
        alerts.raise_alert(f"dup-flag:{gym.id}", "duplicate_signup", f"Possible duplicate gym: {gym.name}",
                           f"Shares details with: {notes}. It may be a second branch. Review in Superadmin.", "info", gym.id)
    alerts.raise_alert(f"signup:{gym.id}", "signup", f"New gym signed up: {gym.name}",
                       f"{gym.city or ''} {pin.pincode}. Owner: {f['fullName']} ({email}, {f['phone']}). "
                       + ("GSTIN verified. " if gst else "No GSTIN. ") + ("Address verified." if pin.verified else "Pincode service was unavailable."), "info", gym.id)
    return user, gym, notice
