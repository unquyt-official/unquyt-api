"""Request plumbing: JSON in/out, auth (user JWT or internal key), friendly errors."""
import functools
import hmac
import json
import logging
from dataclasses import dataclass
from datetime import timedelta

import jwt
from django.conf import settings
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt

from .models import AuthUser, Gym, Profile, utcnow

log = logging.getLogger("torq")
SESSION_DAYS = 30


class ApiError(Exception):
    def __init__(self, status: int, message: str, fields: dict | None = None, code: str | None = None):
        super().__init__(message)
        self.status, self.message, self.fields, self.code = status, message, fields, code


@dataclass
class Caller:
    user: AuthUser
    profile: Profile | None
    gym: Gym | None

    @property
    def role(self) -> str:
        return self.profile.role if self.profile else ""


def issue_token(user: AuthUser) -> str:
    now = utcnow()
    return jwt.encode(
        {"sub": str(user.id), "tv": user.token_version, "iat": now, "exp": now + timedelta(days=SESSION_DAYS)},
        settings.AUTH_JWT_SECRET,
        algorithm="HS256",
    )


def caller_from_token(token: str) -> Caller | None:
    if not token or not settings.AUTH_JWT_SECRET:
        return None
    try:
        claims = jwt.decode(token, settings.AUTH_JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    user = AuthUser.objects.filter(id=claims.get("sub")).first()
    if not user or user.token_version != claims.get("tv"):
        return None  # signed out everywhere (password changed / revoked)
    profile = Profile.objects.filter(user_id=user.id).first()
    if profile and not profile.is_active:
        return None
    gym = Gym.objects.filter(id=profile.gym_id).first() if profile and profile.gym_id else None
    return Caller(user, profile, gym)


def is_internal(request: HttpRequest) -> bool:
    key = settings.INTERNAL_API_KEY
    got = request.headers.get("X-Internal-Key", "")
    return bool(key) and hmac.compare_digest(key, got)


def client_ip(request: HttpRequest) -> str:
    fwd = request.headers.get("X-Torq-Client-Ip") or request.headers.get("X-Forwarded-For", "")
    return (fwd.split(",")[0].strip() if fwd else request.META.get("REMOTE_ADDR", "")) or ""


def endpoint(methods=("GET",), auth="user", roles=None):
    """
    auth: "user" (Bearer session), "internal" (X-Internal-Key from the Next.js server),
          "user_or_internal", or "public".
    roles: allowed Profile roles for user auth (PLATFORM_ADMIN = Superadmin).
    """

    def wrap(fn):
        @csrf_exempt
        @functools.wraps(fn)
        def view(request: HttpRequest, *args, **kwargs):
            if request.method not in methods:
                return JsonResponse({"error": "Method not allowed."}, status=405)
            try:
                request.json = json.loads(request.body or b"{}") if request.body else {}
            except ValueError:
                return JsonResponse({"error": "Body must be JSON."}, status=400)
            if not isinstance(request.json, dict):
                request.json = {}
            request.caller = None
            request.internal = is_internal(request)
            try:
                if auth != "public":
                    token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
                    request.caller = caller_from_token(token) if token else None
                    if auth == "internal" and not request.internal:
                        raise ApiError(401, "Internal key required.")
                    if auth == "user" and not request.caller:
                        raise ApiError(401, "Please sign in again.", code="signed_out")
                    if auth == "user_or_internal" and not (request.caller or request.internal):
                        raise ApiError(401, "Please sign in again.", code="signed_out")
                    if roles and request.caller and request.caller.role not in roles:
                        raise ApiError(403, "You don't have access to this.")
                    if roles and not request.caller and not request.internal:
                        raise ApiError(403, "You don't have access to this.")
                out = fn(request, *args, **kwargs)
                if isinstance(out, JsonResponse):
                    return out
                return JsonResponse(out if out is not None else {"ok": True}, safe=False)
            except ApiError as e:
                body = {"error": e.message}
                if e.fields:
                    body["fields"] = e.fields
                if e.code:
                    body["code"] = e.code
                return JsonResponse(body, status=e.status)
            except Exception:  # never leak internals to the app
                log.exception("Unhandled error in %s", fn.__name__)
                return JsonResponse({"error": "Something went wrong on our side. Please try again."}, status=500)

        return view

    return wrap


def need(data: dict, *keys: str) -> list:
    missing = {k: ["Required."] for k in keys if data.get(k) in (None, "")}
    if missing:
        raise ApiError(400, "Please fill in the highlighted fields.", missing)
    return [data[k] for k in keys]
