"""
What a gym may use right now (plan + Superadmin overrides), current usage,
and limit-crossing alerts. The single source of truth for gating.
"""
from datetime import datetime, timedelta

from django.db import IntegrityError
from django.db.models import Sum
from django.db.models.functions import Coalesce

from ..models import AiUsage, Gym, Profile, UsageSnapshot, utcnow
from . import alerts, platform

DAY = timedelta(days=1)
PAST_DUE_GRACE_DAYS = 7
IST = timedelta(hours=5, minutes=30)


def ist_now() -> datetime:
    return utcnow() + IST


def period_of(dt_utc: datetime | None = None) -> str:
    return ((dt_utc or utcnow()) + IST).strftime("%Y-%m")


def period_start_utc(period: str) -> datetime:
    y, m = map(int, period.split("-"))
    return datetime(y, m, 1) - IST


def next_period(period: str) -> str:
    y, m = map(int, period.split("-"))
    return f"{y + (m == 12)}-{1 if m == 12 else m + 1:02d}"


def ist_day_start_utc() -> datetime:
    n = ist_now()
    return datetime(n.year, n.month, n.day) - IST


def active_members(gym_id) -> int:
    return Profile.objects.filter(gym_id=gym_id, role="MEMBER", is_active=True).count()


def gym_tokens_between(gym_id, start: datetime, end: datetime | None = None) -> int:
    q = AiUsage.objects.filter(gym_id=gym_id, created_at__gte=start)
    if end:
        q = q.filter(created_at__lt=end)
    r = q.aggregate(t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0))
    return int(r["t"] or 0)


def profile_tokens_today(profile_id) -> int:
    r = AiUsage.objects.filter(profile_id=profile_id, created_at__gte=ist_day_start_utc()).aggregate(
        t=Coalesce(Sum("input_tokens"), 0) + Coalesce(Sum("output_tokens"), 0))
    return int(r["t"] or 0)


def entitlements(gym: Gym, cfg: dict | None = None, with_usage: bool = True) -> dict:
    cfg = cfg or platform.get_all()
    now = utcnow()
    paid_until = gym.current_period_end
    paid_now = bool(paid_until and paid_until > now)
    trial_left = gym.trial_ends_at - now
    on_trial = not paid_now and trial_left.total_seconds() > 0

    if gym.is_demo or gym.sub_status == "ACTIVE":
        locked = False
    elif gym.sub_status == "SCHEDULED":
        locked = not paid_now and now > gym.trial_ends_at + 2 * DAY
    elif gym.sub_status == "PAST_DUE":
        locked = now > (paid_until or now) + PAST_DUE_GRACE_DAYS * DAY
    else:
        locked = not paid_now and not on_trial
    suspended = gym.suspended_at is not None
    locked = locked or suspended

    plan_key = "ELITE" if gym.is_demo else ("PRO" if on_trial else gym.saas_plan)
    plan = cfg["plans"].get(plan_key) or cfg["plans"]["PRO"]
    member_limit = plan.get("members")
    if gym.member_limit_override is not None:
        member_limit = None if gym.member_limit_override < 0 else gym.member_limit_override
    ai_tokens = plan.get("aiTokensMonthly") or 0
    if gym.ai_token_limit_override is not None:
        ai_tokens = gym.ai_token_limit_override
    ai_allowed = bool(plan.get("ai")) or (gym.ai_token_limit_override or 0) > 0

    out = {
        "plan": {"key": plan_key, "name": plan.get("name", plan_key)},
        "onTrial": on_trial,
        "trialDaysLeft": max(0, -(-int(trial_left.total_seconds()) // 86400)) if on_trial else 0,
        "paidNow": paid_now,
        "locked": locked,
        "suspended": suspended,
        "suspendReason": gym.suspend_reason,
        "canUseAi": not locked and ai_allowed and cfg["ai"].get("enabled", True),
        "memberLimit": member_limit,
        "aiTokensMonthly": ai_tokens,
        "overageMode": gym.overage_mode,
        "riskStatus": gym.risk_status,
    }
    if with_usage:
        out["activeMembers"] = active_members(gym.id)
        out["aiTokensUsedMonth"] = gym_tokens_between(gym.id, period_start_utc(period_of()))
    return out


def member_limit_error(gym: Gym) -> str | None:
    e = entitlements(gym)
    if e["suspended"]:
        return "This gym is suspended. Contact Torq support."
    if e["locked"]:
        return "Your Torq trial or subscription has ended. Choose a plan on the Billing page to add members."
    if e["memberLimit"] is None or e["activeMembers"] < e["memberLimit"]:
        return None
    if gym.overage_mode == "CHARGE":
        return None  # allowed; billed as overage at month end
    return (f"Your {e['plan']['name']} plan allows {e['memberLimit']} active members. "
            "Upgrade on the Billing page, or ask Torq to raise your limit.")


def _threshold_alerts(gym: Gym, what: str, used: int, limit: int | None, period: str):
    if not limit or limit <= 0:
        return
    pct = used * 100 // limit
    for t in sorted(platform.get("alerts").get("thresholds") or [80, 100]):
        if pct >= t:
            over = t >= 100
            label = "members" if what == "members" else "AI tokens"
            alerts.raise_alert(
                key=f"limit:{what}:{gym.id}:{period}:{t}",
                kind=f"limit_{what}",
                severity="warning" if over else "info",
                title=f"{gym.name} {'reached' if over else 'is at'} {t}% of its {label} limit",
                body=(f"{gym.name} has used {used:,} of {limit:,} {label} this month ({pct}%). "
                      f"Overage mode: {gym.overage_mode}."
                      + (" Extra usage will be billed at month end." if gym.overage_mode == "CHARGE" and over else "")
                      + (" New usage is blocked until you raise the limit or they upgrade." if gym.overage_mode == "BLOCK" and over else "")),
                gym_id=gym.id,
            )
            if over:
                alerts.notify_owners(
                    gym.id, f"You've reached your {label} limit",
                    f"Your gym has used {used:,} of {limit:,} {label} this month."
                    + (" Extra usage is billed at month end." if gym.overage_mode == "CHARGE" else " Upgrade on the Billing page to add more."),
                    key=f"limit-{what}-{period}",
                )


def record_members(gym: Gym, cfg: dict | None = None) -> int:
    """Update this month's peak member count and raise alerts. Returns active members."""
    n = active_members(gym.id)
    period = period_of()
    snap = UsageSnapshot.objects.filter(gym_id=gym.id, period=period).first()
    if not snap:
        try:
            UsageSnapshot.objects.create(gym_id=gym.id, period=period, peak_members=n)
        except IntegrityError:
            UsageSnapshot.objects.filter(gym_id=gym.id, period=period, peak_members__lt=n).update(peak_members=n, updated_at=utcnow())
    elif n > snap.peak_members:
        UsageSnapshot.objects.filter(id=snap.id).update(peak_members=n, updated_at=utcnow())
    if not gym.is_demo:
        e = entitlements(gym, cfg, with_usage=False)
        _threshold_alerts(gym, "members", n, e["memberLimit"], period)
    return n


def record_ai(gym: Gym, cfg: dict | None = None):
    if gym.is_demo:
        return
    e = entitlements(gym, cfg, with_usage=False)
    period = period_of()
    _threshold_alerts(gym, "ai", gym_tokens_between(gym.id, period_start_utc(period)), e["aiTokensMonthly"], period)
