"""Entitlements, usage hooks, AI, and the owner's billing."""
import logging

from django.http import JsonResponse

from ..http import ApiError, endpoint, need
from ..models import Gym, OverageCharge
from ..services import ai, billing, limits

log = logging.getLogger("torq")


def _gym_for(request, gym_id=None) -> Gym:
    if request.internal and gym_id:
        gym = Gym.objects.filter(id=gym_id).first()
    else:
        gym = request.caller.gym if request.caller else None
        if gym and gym_id and str(gym.id) != str(gym_id) and request.caller.role != "PLATFORM_ADMIN":
            raise ApiError(403, "Not your gym.")
        if gym_id and request.caller and request.caller.role == "PLATFORM_ADMIN":
            gym = Gym.objects.filter(id=gym_id).first()
    if not gym:
        raise ApiError(404, "Gym not found.")
    return gym


@endpoint(methods=("GET",), auth="user_or_internal")
def entitlements(request, gym_id):
    return {**limits.entitlements(_gym_for(request, gym_id)), "billingConfigured": billing.configured()}


@endpoint(methods=("GET",), auth="user_or_internal")
def member_limit(request, gym_id):
    return {"error": limits.member_limit_error(_gym_for(request, gym_id))}


@endpoint(methods=("POST",), auth="user_or_internal")
def members_changed(request, gym_id):
    return {"activeMembers": limits.record_members(_gym_for(request, gym_id))}


@endpoint(methods=("POST",), auth="user")
def ai_complete(request):
    c = request.caller
    if not c.profile:
        raise ApiError(403, "No profile.")
    feature, system, messages = need(request.json, "feature", "system", "messages")
    if not isinstance(messages, list) or not messages or len(messages) > 60:
        raise ApiError(400, "Bad messages.")
    clean = []
    for m in messages:
        if not isinstance(m, dict) or m.get("role") not in ("user", "assistant") or not str(m.get("content") or "").strip():
            raise ApiError(400, "Bad messages.")
        clean.append({"role": m["role"], "content": str(m["content"])[:40_000]})
    schema = request.json.get("jsonSchema")
    try:
        return ai.complete(profile=c.profile, gym=c.gym, feature=str(feature)[:40], system=str(system)[:60_000],
                           messages=clean, max_tokens=int(request.json.get("maxTokens") or 4000),
                           json_schema=schema if isinstance(schema, dict) else None)
    except ai.AiError as e:
        return JsonResponse({"error": e.message, "code": e.code}, status=e.status)


@endpoint(methods=("POST",), auth="user", roles=("OWNER",))
def subscribe(request):
    plan, cycle = need(request.json, "plan", "cycle")
    try:
        url = billing.start_subscription(request.caller.gym.id, str(plan), str(cycle), request.headers.get("Idempotency-Key", ""))
    except billing.BillingError as e:
        raise ApiError(e.status, e.message)
    return {"url": url}


@endpoint(methods=("POST",), auth="user", roles=("OWNER",))
def cancel(request):
    try:
        billing.cancel_subscription(request.caller.gym.id)
    except billing.BillingError as e:
        raise ApiError(e.status, e.message)
    return {"message": "Subscription cancelled. Torq keeps working until your paid period ends."}


def charge_json(ch: OverageCharge) -> dict:
    return {"id": str(ch.id), "kind": ch.kind, "period": ch.period, "description": ch.description, "lines": ch.lines,
            "amountPaise": ch.amount_paise, "status": ch.status, "payUrl": ch.razorpay_link_url,
            "createdAt": ch.created_at.isoformat() + "Z", "paidAt": ch.paid_at.isoformat() + "Z" if ch.paid_at else None}


@endpoint(methods=("GET",), auth="user", roles=("OWNER",))
def my_charges(request):
    qs = OverageCharge.objects.filter(gym_id=request.caller.gym.id).exclude(status="CANCELLED").order_by("-created_at")[:24]
    return {"charges": [charge_json(c) for c in qs], "overageMode": request.caller.gym.overage_mode}


@endpoint(methods=("POST",), auth="public")
def razorpay_webhook(request):
    raw = request.body
    if not billing.verify_webhook(raw, request.headers.get("X-Razorpay-Signature")):
        return JsonResponse({"error": "bad signature"}, status=401)
    try:
        result = billing.handle_webhook(raw, request.headers.get("X-Razorpay-Event-Id"), request.json)
    except Exception:
        log.exception("razorpay webhook failed")
        return JsonResponse({"error": "failed"}, status=500)  # Razorpay retries
    return {"ok": True, "result": result}
