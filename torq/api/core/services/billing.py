"""
Torq's own billing with Razorpay: subscriptions (plans) and payment links (usage
overage / manual charges). Idempotent end to end:
  - checkout: one BillingIntent per Idempotency-Key, gym row locked, live checkout reused;
  - webhooks: each X-Razorpay-Event-Id applied once (RazorpayEvent), inside one transaction;
  - payments: unique payment ids; payment links use our charge id as reference_id.
"""
import base64
import hashlib
import hmac
import logging
import os
from datetime import datetime, timedelta

import requests
from django.db import IntegrityError, transaction

from ..models import BillingIntent, Gym, OverageCharge, Profile, RazorpayEvent, RazorpayPlan, SaasPayment, UsageSnapshot, utcnow
from . import alerts, limits, platform

log = logging.getLogger("torq")
API = os.environ.get("RAZORPAY_API_URL", "https://api.razorpay.com/v1").rstrip("/")
LIVE = ("ACTIVE", "SCHEDULED", "PAST_DUE")


class BillingError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message, self.status = message, status


def configured() -> bool:
    return bool(os.environ.get("RAZORPAY_KEY_ID") and os.environ.get("RAZORPAY_KEY_SECRET"))


def rzp(path: str, body: dict | None = None, method: str | None = None) -> dict:
    kid, secret = os.environ.get("RAZORPAY_KEY_ID"), os.environ.get("RAZORPAY_KEY_SECRET")
    if not kid or not secret:
        raise BillingError("Online billing isn't set up yet: add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.", 503)
    auth = base64.b64encode(f"{kid}:{secret}".encode()).decode()
    try:
        r = requests.request(method or ("GET" if body is None else "POST"), API + path,
                             headers={"Authorization": f"Basic {auth}"}, json=body, timeout=20)
    except requests.RequestException as e:
        log.warning("razorpay %s network: %s", path, e)
        raise BillingError("Couldn't reach Razorpay. Please try again.", 502)
    data = r.json() if r.content else {}
    if r.status_code >= 300:
        log.warning("razorpay %s %s: %s", path, r.status_code, data)
        raise BillingError((data.get("error") or {}).get("description") or f"Razorpay error ({r.status_code}).", 502)
    return data


def price_inr(cfg: dict, plan: str, cycle: str) -> int:
    m = int(cfg["plans"][plan]["monthlyInr"])
    return m * 10 if cycle == "YEARLY" else m


def plan_id_for(cfg: dict, plan: str, cycle: str) -> str:
    amount = price_inr(cfg, plan, cycle) * 100
    key = f"{plan}_{cycle}"
    saved = RazorpayPlan.objects.filter(key=key).first()
    if saved and saved.amount == amount:
        return saved.plan_id  # a price change creates a new plan; old subscribers keep theirs
    p = rzp("/plans", {"period": "yearly" if cycle == "YEARLY" else "monthly", "interval": 1,
                       "item": {"name": f"Torq {cfg['plans'][plan]['name']} ({cycle.lower()})", "amount": amount, "currency": "INR"}})
    RazorpayPlan.objects.update_or_create(key=key, defaults={"plan_id": p["id"], "amount": amount})
    return p["id"]


# ---------- subscriptions ----------

def start_subscription(gym_id, plan: str, cycle: str, idem_key: str) -> str:
    cfg = platform.get_all()
    if plan not in cfg["plans"] or cycle not in ("MONTHLY", "YEARLY"):
        raise BillingError("Pick a plan.")
    if not idem_key or not (8 <= len(idem_key) <= 100):
        raise BillingError("Missing idempotency key.")
    key = f"sub:{gym_id}:{idem_key}"
    now = utcnow()
    with transaction.atomic():
        gym = Gym.objects.select_for_update().get(id=gym_id)  # one checkout at a time per gym
        if gym.is_demo:
            raise BillingError("This is the demo gym, so billing is turned off.")
        same = BillingIntent.objects.filter(idempotency_key=key).first()
        if same:
            if same.status == "CREATED" and same.short_url:
                return same.short_url  # retry / double-click: same checkout
            if same.status == "CREATING":
                raise BillingError("Your checkout is being created. Wait a few seconds.", 409)
            raise BillingError(same.error or "That checkout failed. Please try again.")
        if BillingIntent.objects.filter(gym_id=gym.id, status="CREATING", created_at__gte=now - timedelta(minutes=2)).exists():
            raise BillingError("A checkout is already being created. Wait a few seconds.", 409)
        live = BillingIntent.objects.filter(gym_id=gym.id, plan=plan, cycle=cycle, status="CREATED",
                                            razorpay_sub_id=gym.razorpay_sub_id, created_at__gte=now - timedelta(hours=24)).order_by("-created_at").first()
        if live and gym.sub_status == "PENDING" and live.short_url:
            BillingIntent.objects.create(gym_id=gym.id, idempotency_key=key, plan=plan, cycle=cycle, status="CREATED",
                                         razorpay_sub_id=live.razorpay_sub_id, short_url=live.short_url)
            return live.short_url  # unpaid checkout for the same plan: reuse, never a second mandate
        intent = BillingIntent.objects.create(gym_id=gym.id, idempotency_key=key, plan=plan, cycle=cycle)

    try:
        paid_until = gym.current_period_end or now
        start_at = max(gym.trial_ends_at, paid_until, now)
        body = {"plan_id": plan_id_for(cfg, plan, cycle), "total_count": 5 if cycle == "YEARLY" else 60, "quantity": 1,
                "customer_notify": 1, "notes": {"gymId": str(gym.id), "plan": plan, "cycle": cycle, "intent": str(intent.id)}}
        if start_at > now + timedelta(minutes=10):
            body["start_at"] = int((start_at - datetime(1970, 1, 1)).total_seconds())
        sub = rzp("/subscriptions", body)
        if not sub.get("short_url"):
            raise BillingError("Razorpay didn't return a payment page.", 502)
    except BillingError as e:
        BillingIntent.objects.filter(id=intent.id).update(status="FAILED", error=e.message[:300])
        raise

    old = gym.razorpay_sub_id if gym.sub_status in LIVE else None
    with transaction.atomic():
        gym = Gym.objects.select_for_update().get(id=gym_id)
        BillingIntent.objects.filter(id=intent.id).update(status="CREATED", razorpay_sub_id=sub["id"], short_url=sub["short_url"])
        gym.razorpay_sub_id = sub["id"]
        if not (gym.sub_status == "ACTIVE" and paid_until > now):
            gym.sub_status, gym.saas_plan, gym.billing_cycle = "PENDING", plan, cycle
        gym.save()
    if old and old != sub["id"]:
        try:  # the old plan runs to the end of its paid period, then stops
            rzp(f"/subscriptions/{old}/cancel", {"cancel_at_cycle_end": 1})
        except BillingError as e:
            log.warning("cancel old subscription %s: %s", old, e.message)
    return sub["short_url"]


def cancel_subscription(gym_id) -> None:
    with transaction.atomic():
        gym = Gym.objects.select_for_update().get(id=gym_id)
        if not gym.razorpay_sub_id or gym.sub_status not in LIVE:
            raise BillingError("There's no active subscription to cancel.")
        rzp(f"/subscriptions/{gym.razorpay_sub_id}/cancel", {"cancel_at_cycle_end": 1})
        gym.sub_status = "CANCELLED"
        gym.save()


# ---------- webhooks ----------

def verify_webhook(raw: bytes, signature: str | None) -> bool:
    secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "")
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def _from_unix(s):
    return datetime(1970, 1, 1) + timedelta(seconds=int(s)) if s else None


def handle_webhook(raw: bytes, event_id: str | None, evt: dict) -> str:
    """Applies the event exactly once. Raises on failure so Razorpay retries (the event row rolls back)."""
    eid = event_id or "sha256:" + hashlib.sha256(raw).hexdigest()
    with transaction.atomic():
        try:
            with transaction.atomic():
                RazorpayEvent.objects.create(id=eid[:200], event=str(evt.get("event", ""))[:100])
        except IntegrityError:
            return "duplicate"
        return _apply(evt)


def _reward_referrer(gym: Gym):
    if not gym.referred_by_id or gym.referral_reward_at:
        return
    ref = Gym.objects.select_for_update().filter(id=gym.referred_by_id).first()
    if not ref:
        return
    paying = ref.sub_status in ("ACTIVE", "PAST_DUE")
    Gym.objects.filter(id=gym.id).update(referral_reward_at=utcnow(), referral_reward_due=paying)
    if not paying:
        ref.trial_ends_at = max(ref.trial_ends_at, utcnow()) + timedelta(days=30)
        ref.save()
    alerts.notify_owners(ref.id, "🎁 You earned a free month",
                         f"{gym.name} joined Torq with your invite. " + ("We'll refund one month of your subscription." if paying else "Your free period was extended by 30 days."),
                         key=f"ref-reward-{gym.id}")
    if paying:
        alerts.raise_alert(f"ref-refund:{gym.id}", "referral_refund", f"Refund one month to {ref.name}",
                           f"{gym.name} paid for the first time with {ref.name}'s invite. Refund one month in Razorpay, then mark it done.", "info", ref.id)


def _apply(evt: dict) -> str:
    name = evt.get("event", "")
    payload = evt.get("payload") or {}
    if name.startswith("payment_link."):
        return _apply_payment_link(name, payload)
    sub = (payload.get("subscription") or {}).get("entity")
    if not sub:
        return "ignored"
    notes = sub.get("notes") or {}
    gym = Gym.objects.select_for_update().filter(razorpay_sub_id=sub["id"]).first()
    if not gym and notes.get("gymId"):
        gym = Gym.objects.select_for_update().filter(id=notes["gymId"]).first()
    if not gym:
        return "unknown gym"
    if gym.razorpay_sub_id and gym.razorpay_sub_id != sub["id"]:
        return "stale subscription"
    cfg_plans = platform.get("plans")
    plan = notes.get("plan") if notes.get("plan") in cfg_plans else gym.saas_plan
    cycle = notes.get("cycle") if notes.get("cycle") in ("MONTHLY", "YEARLY") else gym.billing_cycle
    period_end = _from_unix(sub.get("current_end"))

    if name == "subscription.authenticated":
        if gym.sub_status in ("PENDING", "TRIAL"):
            gym.sub_status, gym.razorpay_sub_id, gym.saas_plan, gym.billing_cycle = "SCHEDULED", sub["id"], plan, cycle
            gym.save()
        return "scheduled"
    if name in ("subscription.activated", "subscription.charged", "subscription.resumed"):
        gym.sub_status, gym.razorpay_sub_id, gym.saas_plan, gym.billing_cycle = "ACTIVE", sub["id"], plan, cycle
        if period_end:
            gym.current_period_end = period_end
        gym.save()
        pay = (payload.get("payment") or {}).get("entity")
        if name == "subscription.charged" and pay:
            try:
                with transaction.atomic():
                    SaasPayment.objects.create(gym_id=gym.id, razorpay_payment_id=pay["id"], razorpay_sub_id=sub["id"],
                                               amount_paise=int(pay["amount"]), plan=plan, period_end=period_end)
            except IntegrityError:
                return "active"  # this payment was already recorded
            alerts.notify_owners(gym.id, "Torq subscription paid",
                                 f"₹{int(pay['amount']) / 100:,.0f} received for Torq {cfg_plans[plan]['name']}. Thank you!", key=f"paid-{pay['id']}")
            alerts.raise_alert(f"paid:{pay['id']}", "payment", f"{gym.name} paid ₹{int(pay['amount']) / 100:,.0f}",
                               f"Torq {cfg_plans[plan]['name']} ({cycle.lower()}).", "info", gym.id)
            _reward_referrer(gym)
        return "active"
    if name in ("subscription.pending", "subscription.halted"):
        gym.sub_status = "PAST_DUE"
        gym.save()
        day = period_end.strftime("%Y-%m-%d") if period_end else ""
        alerts.notify_owners(gym.id, "Torq payment failed",
                             "We couldn't charge your Torq subscription. Update your UPI or card from the Billing page to avoid interruption.",
                             key=f"past-due-{sub['id']}-{day}")
        alerts.raise_alert(f"past-due:{sub['id']}:{day}", "payment_failed", f"Payment failed: {gym.name}",
                           "Razorpay couldn't charge their subscription. It retries automatically.", "warning", gym.id)
        return "past due"
    if name == "subscription.cancelled":
        gym.sub_status = "CANCELLED"
        gym.save()
        return "cancelled"
    if name in ("subscription.completed", "subscription.expired"):
        gym.sub_status = "ENDED"
        gym.save()
        return "ended"
    return "ignored"


def _apply_payment_link(name: str, payload: dict) -> str:
    link = (payload.get("payment_link") or {}).get("entity") or {}
    pay = (payload.get("payment") or {}).get("entity") or {}
    charge = OverageCharge.objects.select_for_update().filter(razorpay_link_id=link.get("id")).first()
    if not charge and (link.get("notes") or {}).get("chargeId"):
        charge = OverageCharge.objects.select_for_update().filter(id=link["notes"]["chargeId"]).first()
    if not charge:
        return "unknown charge"
    if name == "payment_link.paid":
        if charge.status == "PAID":
            return "already paid"
        charge.status, charge.paid_at = "PAID", utcnow()
        charge.razorpay_payment_id = pay.get("id") or charge.razorpay_payment_id
        charge.save()
        gym = Gym.objects.get(id=charge.gym_id)
        alerts.raise_alert(f"charge-paid:{charge.id}", "payment", f"{gym.name} paid ₹{charge.amount_paise / 100:,.0f}",
                           charge.description, "info", gym.id)
        return "charge paid"
    if name in ("payment_link.cancelled", "payment_link.expired") and charge.status in ("PENDING", "SENT"):
        charge.status = "CANCELLED"
        charge.save()
        return "charge cancelled"
    return "ignored"


# ---------- overage & manual charges ----------

def overage_lines(gym: Gym, period: str, cfg: dict | None = None) -> list[dict]:
    cfg = cfg or platform.get_all()
    ent = limits.entitlements(gym, cfg, with_usage=False)
    rates = cfg["overage"]
    member_rate = gym.overage_member_paise if gym.overage_member_paise is not None else int(rates["memberPaise"])
    token_rate = gym.overage_token_paise if gym.overage_token_paise is not None else int(rates["tokenPaisePer1k"])
    lines = []
    snap = UsageSnapshot.objects.filter(gym_id=gym.id, period=period).first()
    peak = snap.peak_members if snap else (limits.active_members(gym.id) if period == limits.period_of() else 0)
    if ent["memberLimit"] is not None and peak > ent["memberLimit"]:
        extra = peak - ent["memberLimit"]
        lines.append({"label": f"Extra active members ({peak} peak vs {ent['memberLimit']} included)", "quantity": extra,
                      "unitPaise": member_rate, "amountPaise": extra * member_rate})
    budget = ent["aiTokensMonthly"] or 0
    used = limits.gym_tokens_between(gym.id, limits.period_start_utc(period), limits.period_start_utc(limits.next_period(period)))
    if budget and used > budget:
        k = -(-(used - budget) // 1000)
        lines.append({"label": f"Extra AI usage ({used:,} tokens vs {budget:,} included), per 1,000 tokens", "quantity": k,
                      "unitPaise": token_rate, "amountPaise": k * token_rate})
    return lines


def bill_overage(gym: Gym, period: str, created_by: str = "system", force: bool = False) -> OverageCharge | None:
    """One overage charge per gym per month (idempotent). Returns None when nothing to bill."""
    cfg = platform.get_all()
    if gym.is_demo or (gym.overage_mode != "CHARGE" and not force):
        return None
    lines = overage_lines(gym, period, cfg)
    total = sum(line["amountPaise"] for line in lines)
    if total <= 0 or (not force and total < int(cfg["overage"]["minChargePaise"])):
        return None
    key = f"overage:{gym.id}:{period}"
    try:
        with transaction.atomic():
            charge = OverageCharge.objects.create(gym_id=gym.id, idempotency_key=key, period=period, kind="OVERAGE",
                                                  description=f"Torq usage beyond your plan, {period}", lines=lines,
                                                  amount_paise=total, created_by=created_by)
    except IntegrityError:
        return OverageCharge.objects.get(idempotency_key=key)  # already billed for this month
    alerts.raise_alert(f"overage:{gym.id}:{period}", "overage", f"Overage charge for {gym.name}: ₹{total / 100:,.0f}",
                       "; ".join(line["label"] for line in lines), "warning", gym.id)
    return charge


def create_manual_charge(gym: Gym, amount_paise: int, description: str, created_by: str, idem_key: str) -> OverageCharge:
    if amount_paise < 100:
        raise BillingError("The amount must be at least ₹1.")
    key = f"manual:{gym.id}:{idem_key}"
    try:
        with transaction.atomic():
            return OverageCharge.objects.create(gym_id=gym.id, idempotency_key=key, kind="MANUAL", description=description[:300],
                                                lines=[{"label": description[:300], "quantity": 1, "unitPaise": amount_paise, "amountPaise": amount_paise}],
                                                amount_paise=amount_paise, created_by=created_by)
    except IntegrityError:
        return OverageCharge.objects.get(idempotency_key=key)


def send_charge(charge_id) -> OverageCharge:
    """Creates (once) a Razorpay payment link for the charge and tells the owner."""
    with transaction.atomic():
        charge = OverageCharge.objects.select_for_update().get(id=charge_id)
        if charge.status in ("PAID", "WAIVED", "CANCELLED"):
            raise BillingError(f"This charge is {charge.status.lower()}.")
        if charge.razorpay_link_url:
            return charge
        gym = Gym.objects.get(id=charge.gym_id)
        owner = Profile.objects.filter(gym_id=gym.id, role="OWNER").order_by("created_at").first()
        customer = {"name": (owner.full_name if owner else gym.name)[:50]}
        if owner and owner.email:
            customer["email"] = owner.email
        phone = (owner.phone if owner and owner.phone else gym.phone) or ""
        if phone:
            customer["contact"] = phone
        body = {"amount": charge.amount_paise, "currency": "INR", "description": charge.description[:2048],
                "reference_id": str(charge.id), "customer": customer, "notify": {"sms": True, "email": True},
                "reminder_enable": True, "notes": {"chargeId": str(charge.id), "gymId": str(gym.id)}}
        try:
            link = rzp("/payment_links", body)
        except BillingError as e:
            if "reference_id" not in e.message.lower():
                raise
            found = rzp(f"/payment_links?reference_id={charge.id}")  # created earlier but not saved: reuse it
            items = found.get("payment_links") or []
            if not items:
                raise
            link = items[0]
        charge.razorpay_link_id, charge.razorpay_link_url, charge.status = link["id"], link.get("short_url"), "SENT"
        charge.save()
    alerts.notify_owners(gym.id, f"Torq bill: ₹{charge.amount_paise / 100:,.0f}", charge.description,
                         key=f"charge-{charge.id}", href="/owner/billing")
    return charge
