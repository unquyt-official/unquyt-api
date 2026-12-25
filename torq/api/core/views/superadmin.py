"""Superadmin: monitor every gym's usage, set limits, bill overage, control the platform."""
import os
from datetime import timedelta

from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import Coalesce

from ..http import ApiError, endpoint, need
from ..models import AdminAlert, AiUsage, AuthUser, CheckIn, Gym, OverageCharge, Profile, SaasPayment, utcnow
from ..services import accounts, ai, alerts, billing, limits, platform
from .gyms import charge_json

SA = dict(auth="user", roles=("PLATFORM_ADMIN",))


def iso(d):
    return d.isoformat() + "Z" if d else None


def _month_tokens(gym_ids=None) -> dict:
    start = limits.period_start_utc(limits.period_of())
    q = AiUsage.objects.filter(created_at__gte=start, gym_id__isnull=False)
    if gym_ids is not None:
        q = q.filter(gym_id__in=gym_ids)
    rows = q.values("gym_id").annotate(t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0), n=Count("id"))
    return {str(r["gym_id"]): (int(r["t"]), r["n"]) for r in rows}


def gym_row(g: Gym, cfg, members, tokens, last_login, checkins) -> dict:
    e = limits.entitlements(g, cfg, with_usage=False)
    t, calls = tokens.get(str(g.id), (0, 0))
    return {
        "id": str(g.id), "name": g.name, "slug": g.slug, "city": g.city, "state": g.state, "isDemo": g.is_demo,
        "plan": g.saas_plan, "effectivePlan": e["plan"]["key"], "subStatus": g.sub_status, "onTrial": e["onTrial"],
        "trialEndsAt": iso(g.trial_ends_at), "paidUntil": iso(g.current_period_end), "locked": e["locked"],
        "suspended": e["suspended"], "riskStatus": g.risk_status,
        "activeMembers": members.get(str(g.id), 0), "memberLimit": e["memberLimit"],
        "aiTokens": t, "aiCalls": calls, "aiTokenLimit": e["aiTokensMonthly"], "overageMode": g.overage_mode,
        "lastLoginAt": iso(last_login.get(str(g.id))), "checkIns30d": checkins.get(str(g.id), 0), "createdAt": iso(g.created_at),
    }


def _usage_maps(gym_ids=None):
    pq = Profile.objects.filter(role="MEMBER", is_active=True)
    lq = Profile.objects.exclude(user_id=None)
    cq = CheckIn.objects.filter(at__gte=utcnow() - timedelta(days=30))
    if gym_ids is not None:
        pq, lq, cq = pq.filter(gym_id__in=gym_ids), lq.filter(gym_id__in=gym_ids), cq.filter(gym_id__in=gym_ids)
    members = {str(r["gym_id"]): r["n"] for r in pq.values("gym_id").annotate(n=Count("id"))}
    users = {u.id: u.last_login_at for u in AuthUser.objects.filter(id__in=lq.values("user_id"))}
    last = {}
    for p in lq.values("gym_id", "user_id"):
        at = users.get(p["user_id"])
        if at and (str(p["gym_id"]) not in last or at > last[str(p["gym_id"])]):
            last[str(p["gym_id"])] = at
    checkins = {str(r["gym_id"]): r["n"] for r in cq.values("gym_id").annotate(n=Count("id"))}
    return members, last, checkins


@endpoint(methods=("GET",), **SA)
def overview(request):
    cfg = platform.get_all()
    gyms = list(Gym.objects.filter(is_demo=False))
    members, last, checkins = _usage_maps()
    tokens = _month_tokens()
    rows = [gym_row(g, cfg, members, tokens, last, checkins) for g in gyms]
    paying = [g for g in gyms if g.sub_status in ("ACTIVE", "PAST_DUE")]
    mrr = sum(int(cfg["plans"].get(g.saas_plan, cfg["plans"]["PRO"])["monthlyInr"]) * (10 / 12 if g.billing_cycle == "YEARLY" else 1) for g in paying)
    start = limits.period_start_utc(limits.period_of())
    by_feature = list(AiUsage.objects.filter(created_at__gte=start).values("feature").annotate(
        t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0), n=Count("id")).order_by("-t"))
    near = [r for r in rows if (r["memberLimit"] and r["activeMembers"] >= 0.8 * r["memberLimit"]) or (r["aiTokenLimit"] and r["aiTokens"] >= 0.8 * r["aiTokenLimit"])]
    return {
        "stats": {
            "gyms": len(gyms), "paying": len(paying), "onTrial": sum(r["onTrial"] for r in rows),
            "locked": sum(r["locked"] for r in rows), "flagged": sum(r["riskStatus"] != "OK" for r in rows),
            "suspended": sum(r["suspended"] for r in rows), "mrrInr": round(mrr),
            "activeMembers": sum(members.values()), "aiTokensMonth": sum(t for t, _ in tokens.values()),
            "aiErrorsMonth": AiUsage.objects.filter(created_at__gte=start, ok=False).count(),
            "unpaidChargesPaise": OverageCharge.objects.filter(status__in=("PENDING", "SENT")).aggregate(s=Coalesce(Sum("amount_paise"), 0))["s"],
            "revenue30dPaise": SaasPayment.objects.filter(paid_at__gte=utcnow() - timedelta(days=30)).aggregate(s=Coalesce(Sum("amount_paise"), 0))["s"]
                               + OverageCharge.objects.filter(status="PAID", paid_at__gte=utcnow() - timedelta(days=30)).aggregate(s=Coalesce(Sum("amount_paise"), 0))["s"],
        },
        "nearLimits": near[:20],
        "aiByFeature": by_feature,
        "alerts": [alert_json(a) for a in AdminAlert.objects.filter(read_at=None).order_by("-created_at")[:10]],
        "unreadAlerts": AdminAlert.objects.filter(read_at=None).count(),
        "ai": {"provider": cfg["ai"]["provider"], "model": cfg["ai"]["models"].get(cfg["ai"]["provider"]),
               "configured": {p: ai.configured(p) for p in ai.PROVIDERS}},
        "billingConfigured": billing.configured(),
    }


@endpoint(methods=("GET",), **SA)
def gyms(request):
    cfg = platform.get_all()
    qs = Gym.objects.all().order_by("-created_at")
    s = request.GET.get("q", "").strip()
    if s:
        qs = qs.filter(Q(name__icontains=s) | Q(slug__icontains=s) | Q(city__icontains=s) | Q(phone__icontains=s) | Q(owner_email_norm__icontains=s.lower()))
    f = request.GET.get("filter", "")
    gl = list(qs[:500])
    ids = [g.id for g in gl]
    members, last, checkins = _usage_maps(ids)
    rows = [gym_row(g, cfg, members, _month_tokens(ids), last, checkins) for g in gl] if gl else []
    filters = {
        "paying": lambda r: r["subStatus"] in ("ACTIVE", "PAST_DUE"), "trial": lambda r: r["onTrial"], "locked": lambda r: r["locked"],
        "flagged": lambda r: r["riskStatus"] != "OK", "suspended": lambda r: r["suspended"],
        "near": lambda r: bool((r["memberLimit"] and r["activeMembers"] >= 0.8 * r["memberLimit"]) or (r["aiTokenLimit"] and r["aiTokens"] >= 0.8 * r["aiTokenLimit"])),
    }
    if f in filters:
        rows = [r for r in rows if filters[f](r)]
    return {"gyms": rows}


def _gym(gym_id) -> Gym:
    g = Gym.objects.filter(id=gym_id).first()
    if not g:
        raise ApiError(404, "Gym not found.")
    return g


@endpoint(methods=("GET", "PATCH"), **SA)
def gym_detail(request, gym_id):
    g = _gym(gym_id)
    if request.method == "PATCH":
        _update_gym(g, request.json, request.caller.user.email)
        g = _gym(gym_id)
    cfg = platform.get_all()
    members, last, checkins = _usage_maps([g.id])
    row = gym_row(g, cfg, members, _month_tokens([g.id]), last, checkins)
    start = limits.period_start_utc(limits.period_of())
    people = Profile.objects.filter(gym_id=g.id).exclude(role="MEMBER", user_id=None).order_by("role", "full_name")[:300]
    usage = {str(r["profile_id"]): r for r in AiUsage.objects.filter(gym_id=g.id, created_at__gte=start).values("profile_id").annotate(
        t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0), n=Count("id"), last=Max("created_at"))}
    today = {str(r["profile_id"]): r["t"] for r in AiUsage.objects.filter(gym_id=g.id, created_at__gte=limits.ist_day_start_utc()).values("profile_id").annotate(
        t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0))}
    logins = {u.id: u for u in AuthUser.objects.filter(id__in=[p.user_id for p in people if p.user_id])}
    owner = Profile.objects.filter(gym_id=g.id, role="OWNER").order_by("created_at").first()
    lines = billing.overage_lines(g, limits.period_of(), cfg)
    return {
        "gym": {**row, "address": g.address, "pincode": g.pincode, "phone": g.phone, "gstin": g.gstin, "gstVerified": g.gst_verified,
                "addressCheck": g.address_check, "riskNotes": g.risk_notes, "suspendReason": g.suspend_reason,
                "memberLimitOverride": g.member_limit_override, "aiTokenLimitOverride": g.ai_token_limit_override,
                "overageMemberPaise": g.overage_member_paise, "overageTokenPaise": g.overage_token_paise,
                "billingCycle": g.billing_cycle, "razorpaySubId": g.razorpay_sub_id},
        "owner": {"id": str(owner.id), "name": owner.full_name, "email": owner.email, "phone": owner.phone} if owner else None,
        "people": [{
            "id": str(p.id), "name": p.full_name, "role": p.role, "email": p.email, "active": p.is_active, "hasLogin": bool(p.user_id),
            "lastLoginAt": iso(logins[p.user_id].last_login_at) if p.user_id in logins else None,
            "aiTokensMonth": int(usage.get(str(p.id), {}).get("t", 0)), "aiCallsMonth": usage.get(str(p.id), {}).get("n", 0),
            "aiTokensToday": int(today.get(str(p.id), 0)), "aiDailyLimit": ai.daily_limit_for(p, cfg), "aiDailyOverride": p.ai_daily_token_limit,
        } for p in people],
        "charges": [charge_json(c) for c in OverageCharge.objects.filter(gym_id=g.id).order_by("-created_at")[:50]],
        "overagePreview": {"period": limits.period_of(), "lines": lines, "totalPaise": sum(x["amountPaise"] for x in lines)},
        "payments": [{"id": p.razorpay_payment_id, "amountPaise": p.amount_paise, "plan": p.plan, "paidAt": iso(p.paid_at)}
                     for p in SaasPayment.objects.filter(gym_id=g.id).order_by("-paid_at")[:24]],
        "alerts": [alert_json(a) for a in AdminAlert.objects.filter(gym_id=g.id).order_by("-created_at")[:20]],
        "defaults": {"plans": cfg["plans"], "overage": cfg["overage"], "userDailyTokens": cfg["userDailyTokens"]},
    }


def _int_or_none(v, field):
    if v in (None, ""):
        return None
    try:
        return int(v)
    except (TypeError, ValueError):
        raise ApiError(400, f"{field} must be a number.", {field: ["Must be a number."]})


def _update_gym(g: Gym, d: dict, by: str):
    if "memberLimitOverride" in d:
        g.member_limit_override = _int_or_none(d["memberLimitOverride"], "memberLimitOverride")
    if "aiTokenLimitOverride" in d:
        g.ai_token_limit_override = _int_or_none(d["aiTokenLimitOverride"], "aiTokenLimitOverride")
    if "overageMemberPaise" in d:
        g.overage_member_paise = _int_or_none(d["overageMemberPaise"], "overageMemberPaise")
    if "overageTokenPaise" in d:
        g.overage_token_paise = _int_or_none(d["overageTokenPaise"], "overageTokenPaise")
    if "overageMode" in d:
        if d["overageMode"] not in ("BLOCK", "CHARGE"):
            raise ApiError(400, "Overage mode must be BLOCK or CHARGE.")
        g.overage_mode = d["overageMode"]
    if "plan" in d:
        if d["plan"] not in platform.get("plans"):
            raise ApiError(400, "Unknown plan.")
        g.saas_plan = d["plan"]
    if d.get("extendTrialDays"):
        days = _int_or_none(d["extendTrialDays"], "extendTrialDays")
        g.trial_ends_at = max(g.trial_ends_at, utcnow()) + timedelta(days=days)
        if g.sub_status in ("ENDED", "CANCELLED") and not g.current_period_end:
            g.sub_status = "TRIAL"
    if d.get("compUntil"):  # free access until a date (e.g. pilot gyms)
        from datetime import datetime
        try:
            g.current_period_end = datetime.fromisoformat(str(d["compUntil"])[:10])
        except ValueError:
            raise ApiError(400, "compUntil must be a date (YYYY-MM-DD).")
    if "suspend" in d:
        if d["suspend"]:
            g.suspended_at, g.suspend_reason = utcnow(), (str(d.get("reason") or "") or "Suspended by Torq")[:200]
        else:
            g.suspended_at, g.suspend_reason = None, None
    if "riskStatus" in d:
        if d["riskStatus"] not in ("OK", "FLAGGED", "BLOCKED"):
            raise ApiError(400, "Bad risk status.")
        g.risk_status = d["riskStatus"]
        if d["riskStatus"] == "OK":
            g.risk_notes = (g.risk_notes or "") + f" [cleared by {by}]"
    g.save()


@endpoint(methods=("POST",), **SA)
def gym_charge(request, gym_id):
    """Create a manual charge, or bill this month's overage now. Optionally send the payment link."""
    g = _gym(gym_id)
    try:
        if request.json.get("type") == "overage":
            ch = billing.bill_overage(g, limits.period_of(), request.caller.user.email, force=True)
            if not ch:
                raise ApiError(400, "Nothing to bill: this gym is within its limits this month.")
        else:
            amount_inr, description = need(request.json, "amountInr", "description")
            key = request.headers.get("Idempotency-Key", "")
            if len(key) < 8:
                raise ApiError(400, "Missing idempotency key.")
            ch = billing.create_manual_charge(g, int(round(float(amount_inr) * 100)), str(description), request.caller.user.email, key)
        if request.json.get("send"):
            ch = billing.send_charge(ch.id)
    except billing.BillingError as e:
        raise ApiError(e.status, e.message)
    except (TypeError, ValueError):
        raise ApiError(400, "Enter a valid amount.", {"amountInr": ["Enter a number."]})
    return {"charge": charge_json(ch)}


@endpoint(methods=("POST",), **SA)
def charge_action(request, charge_id):
    action = request.json.get("action")
    ch = OverageCharge.objects.filter(id=charge_id).first()
    if not ch:
        raise ApiError(404, "Charge not found.")
    try:
        if action == "send":
            ch = billing.send_charge(ch.id)
        elif action in ("waive", "cancel", "mark_paid"):
            if ch.status == "PAID":
                raise ApiError(400, "This charge is already paid.")
            ch.status = {"waive": "WAIVED", "cancel": "CANCELLED", "mark_paid": "PAID"}[action]
            if action == "mark_paid":
                ch.paid_at = utcnow()
            ch.save()
            if ch.razorpay_link_id and action != "mark_paid":
                try:
                    billing.rzp(f"/payment_links/{ch.razorpay_link_id}/cancel", {})
                except billing.BillingError:
                    pass
        else:
            raise ApiError(400, "Unknown action.")
    except billing.BillingError as e:
        raise ApiError(e.status, e.message)
    return {"charge": charge_json(ch)}


@endpoint(methods=("PATCH",), **SA)
def profile_limits(request, profile_id):
    p = Profile.objects.filter(id=profile_id).first()
    if not p:
        raise ApiError(404, "Person not found.")
    p.ai_daily_token_limit = _int_or_none(request.json.get("aiDailyTokenLimit"), "aiDailyTokenLimit")
    p.save()
    return {"ok": True}


@endpoint(methods=("POST",), **SA)
def reset_password(request, profile_id):
    p = Profile.objects.filter(id=profile_id).first()
    if not p or not p.user_id:
        raise ApiError(404, "They don't have a login.")
    user = AuthUser.objects.get(id=p.user_id)
    pw = accounts.temporary_password()
    accounts.set_password(user, pw)
    alerts.raise_alert(f"pw-reset:{p.id}:{utcnow().isoformat()}", "audit", f"Password reset for {p.full_name}",
                       f"By {request.caller.user.email}.", "info", p.gym_id)
    return {"email": user.email, "password": pw}


@endpoint(methods=("GET", "PUT"), **SA)
def settings_view(request):
    if request.method == "PUT":
        for key, value in (request.json or {}).items():
            if key in platform.DEFAULTS and isinstance(value, dict):
                if key == "ai" and value.get("provider") and value["provider"] not in ai.PROVIDERS:
                    raise ApiError(400, "Unknown AI provider.")
                platform.put(key, value)
    cfg = platform.get_all()
    return {"settings": cfg, "aiConfigured": {p: ai.configured(p) for p in ai.PROVIDERS},
            "billingConfigured": billing.configured(), "alertRecipients": alerts.superadmin_emails(),
            "emailConfigured": bool(os.environ.get("EMAIL_HOST") or os.environ.get("RESEND_API_KEY"))}


@endpoint(methods=("POST",), **SA)
def ai_test(request):
    try:
        out = ai.complete(profile=request.caller.profile, gym=None, feature="superadmin_test",
                          system="You are a connectivity check. Reply with one short sentence.",
                          messages=[{"role": "user", "content": "Say hello to the Torq superadmin."}], max_tokens=200)
    except ai.AiError as e:
        return {"ok": False, "error": e.message}
    return {"ok": True, "text": out["text"][:300], "provider": out["provider"], "model": out["model"], "usage": out["usage"]}


def alert_json(a: AdminAlert) -> dict:
    return {"id": str(a.id), "kind": a.kind, "severity": a.severity, "title": a.title, "body": a.body,
            "gymId": str(a.gym_id) if a.gym_id else None, "emailed": bool(a.emailed_at), "read": bool(a.read_at), "createdAt": iso(a.created_at)}


@endpoint(methods=("GET", "POST"), **SA)
def alerts_view(request):
    if request.method == "POST":
        ids = request.json.get("ids")
        q = AdminAlert.objects.filter(read_at=None)
        if ids != "all":
            q = q.filter(id__in=ids or [])
        q.update(read_at=utcnow())
    qs = AdminAlert.objects.all().order_by("-created_at")
    if request.GET.get("unread"):
        qs = qs.filter(read_at=None)
    return {"alerts": [alert_json(a) for a in qs[:200]], "unread": AdminAlert.objects.filter(read_at=None).count()}
