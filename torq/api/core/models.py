"""
Unmanaged models over the tables Prisma owns (prisma/schema.prisma is the schema
of record; run Prisma migrations, never `manage.py migrate`). Column names are
Prisma's camelCase. Timestamps are naive UTC (see settings.USE_TZ).
"""
import uuid
from datetime import datetime, timezone

from django.db import models


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def C(name):  # noqa: N802 - short helper for db_column
    return {"db_column": name}


class Base(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)

    class Meta:
        abstract = True
        managed = False


class AuthUser(Base):
    email = models.TextField(unique=True)
    password_hash = models.TextField(**C("passwordHash"))
    token_version = models.IntegerField(default=0, **C("tokenVersion"))
    last_login_at = models.DateTimeField(null=True, **C("lastLoginAt"))
    last_login_ip = models.TextField(null=True, **C("lastLoginIp"))
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))
    updated_at = models.DateTimeField(default=utcnow, **C("updatedAt"))

    class Meta(Base.Meta):
        db_table = "AuthUser"


class Gym(Base):
    name = models.TextField()
    slug = models.TextField(unique=True)
    phone = models.TextField(null=True)
    address = models.TextField(null=True)
    city = models.TextField(null=True)
    gstin = models.TextField(null=True)
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))
    updated_at = models.DateTimeField(default=utcnow, **C("updatedAt"))
    saas_plan = models.TextField(default="PRO", **C("saasPlan"))
    billing_cycle = models.TextField(default="MONTHLY", **C("billingCycle"))
    sub_status = models.TextField(default="TRIAL", **C("subStatus"))
    trial_ends_at = models.DateTimeField(**C("trialEndsAt"))
    current_period_end = models.DateTimeField(null=True, **C("currentPeriodEnd"))
    razorpay_sub_id = models.TextField(null=True, unique=True, **C("razorpaySubId"))
    is_demo = models.BooleanField(default=False, **C("isDemo"))
    referred_by_id = models.UUIDField(null=True, **C("referredById"))
    referral_reward_at = models.DateTimeField(null=True, **C("referralRewardAt"))
    referral_reward_due = models.BooleanField(default=False, **C("referralRewardDue"))
    pincode = models.TextField(null=True)
    state = models.TextField(null=True)
    address_check = models.TextField(null=True, **C("addressCheck"))
    gst_verified = models.BooleanField(default=False, **C("gstVerified"))
    owner_email_norm = models.TextField(null=True, **C("ownerEmailNorm"))
    phone_norm = models.TextField(null=True, **C("phoneNorm"))
    pan = models.TextField(null=True)
    address_key = models.TextField(null=True, **C("addressKey"))
    signup_ip_hash = models.TextField(null=True, **C("signupIpHash"))
    risk_status = models.TextField(default="OK", **C("riskStatus"))
    risk_notes = models.TextField(null=True, **C("riskNotes"))
    suspended_at = models.DateTimeField(null=True, **C("suspendedAt"))
    suspend_reason = models.TextField(null=True, **C("suspendReason"))
    member_limit_override = models.IntegerField(null=True, **C("memberLimitOverride"))
    ai_token_limit_override = models.IntegerField(null=True, **C("aiTokenLimitOverride"))
    overage_mode = models.TextField(default="BLOCK", **C("overageMode"))
    overage_member_paise = models.IntegerField(null=True, **C("overageMemberPaise"))
    overage_token_paise = models.IntegerField(null=True, **C("overageTokenPaise"))

    class Meta(Base.Meta):
        db_table = "Gym"

    def save(self, *args, **kwargs):
        self.updated_at = utcnow()
        super().save(*args, **kwargs)


class Profile(Base):
    user_id = models.UUIDField(null=True, unique=True, **C("userId"))
    gym_id = models.UUIDField(null=True, **C("gymId"))
    role = models.TextField(default="MEMBER")  # Postgres enum "Role"
    full_name = models.TextField(**C("fullName"))
    email = models.TextField(null=True)
    phone = models.TextField(null=True)
    is_active = models.BooleanField(default=True, **C("isActive"))
    trainer_id = models.UUIDField(null=True, **C("trainerId"))
    ai_daily_token_limit = models.IntegerField(null=True, **C("aiDailyTokenLimit"))
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))
    updated_at = models.DateTimeField(default=utcnow, **C("updatedAt"))

    class Meta(Base.Meta):
        db_table = "Profile"

    def save(self, *args, **kwargs):
        self.updated_at = utcnow()
        super().save(*args, **kwargs)


class Notification(Base):
    gym_id = models.UUIDField(**C("gymId"))
    recipient_id = models.UUIDField(**C("recipientId"))
    kind = models.TextField()
    title = models.TextField()
    body = models.TextField(null=True)
    href = models.TextField(null=True)
    key = models.TextField(null=True)
    read_at = models.DateTimeField(null=True, **C("readAt"))
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))

    class Meta(Base.Meta):
        db_table = "Notification"


class CheckIn(Base):
    gym_id = models.UUIDField(**C("gymId"))
    member_id = models.UUIDField(**C("memberId"))
    date = models.DateField()
    at = models.DateTimeField(default=utcnow)

    class Meta(Base.Meta):
        db_table = "CheckIn"


class RazorpayPlan(models.Model):
    key = models.TextField(primary_key=True)
    plan_id = models.TextField(unique=True, **C("planId"))
    amount = models.IntegerField()
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))

    class Meta:
        managed = False
        db_table = "RazorpayPlan"


class SaasPayment(Base):
    gym_id = models.UUIDField(**C("gymId"))
    razorpay_payment_id = models.TextField(unique=True, **C("razorpayPaymentId"))
    razorpay_sub_id = models.TextField(**C("razorpaySubId"))
    amount_paise = models.IntegerField(**C("amountPaise"))
    plan = models.TextField()
    period_end = models.DateTimeField(null=True, **C("periodEnd"))
    paid_at = models.DateTimeField(default=utcnow, **C("paidAt"))

    class Meta(Base.Meta):
        db_table = "SaasPayment"


class AiUsage(Base):
    gym_id = models.UUIDField(null=True, **C("gymId"))
    profile_id = models.UUIDField(null=True, **C("profileId"))
    feature = models.TextField()
    provider = models.TextField()
    model = models.TextField()
    input_tokens = models.IntegerField(default=0, **C("inputTokens"))
    output_tokens = models.IntegerField(default=0, **C("outputTokens"))
    ok = models.BooleanField(default=True)
    error = models.TextField(null=True)
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))

    class Meta(Base.Meta):
        db_table = "AiUsage"


class PlatformSetting(models.Model):
    key = models.TextField(primary_key=True)
    value = models.JSONField()
    updated_at = models.DateTimeField(default=utcnow, **C("updatedAt"))

    class Meta:
        managed = False
        db_table = "PlatformSetting"


class AdminAlert(Base):
    key = models.TextField(unique=True)
    kind = models.TextField()
    severity = models.TextField(default="info")
    title = models.TextField()
    body = models.TextField(null=True)
    gym_id = models.UUIDField(null=True, **C("gymId"))
    emailed_at = models.DateTimeField(null=True, **C("emailedAt"))
    read_at = models.DateTimeField(null=True, **C("readAt"))
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))

    class Meta(Base.Meta):
        db_table = "AdminAlert"


class UsageSnapshot(Base):
    gym_id = models.UUIDField(**C("gymId"))
    period = models.TextField()
    peak_members = models.IntegerField(default=0, **C("peakMembers"))
    updated_at = models.DateTimeField(default=utcnow, **C("updatedAt"))

    class Meta(Base.Meta):
        db_table = "UsageSnapshot"


class OverageCharge(Base):
    gym_id = models.UUIDField(**C("gymId"))
    idempotency_key = models.TextField(unique=True, **C("idempotencyKey"))
    period = models.TextField(null=True)
    kind = models.TextField()
    description = models.TextField()
    lines = models.JSONField(null=True)
    amount_paise = models.IntegerField(**C("amountPaise"))
    status = models.TextField(default="PENDING")
    razorpay_link_id = models.TextField(null=True, unique=True, **C("razorpayLinkId"))
    razorpay_link_url = models.TextField(null=True, **C("razorpayLinkUrl"))
    razorpay_payment_id = models.TextField(null=True, unique=True, **C("razorpayPaymentId"))
    created_by = models.TextField(null=True, **C("createdBy"))
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))
    paid_at = models.DateTimeField(null=True, **C("paidAt"))

    class Meta(Base.Meta):
        db_table = "OverageCharge"


class BillingIntent(Base):
    gym_id = models.UUIDField(**C("gymId"))
    idempotency_key = models.TextField(unique=True, **C("idempotencyKey"))
    plan = models.TextField()
    cycle = models.TextField()
    razorpay_sub_id = models.TextField(null=True, **C("razorpaySubId"))
    short_url = models.TextField(null=True, **C("shortUrl"))
    status = models.TextField(default="CREATING")
    error = models.TextField(null=True)
    created_at = models.DateTimeField(default=utcnow, **C("createdAt"))

    class Meta(Base.Meta):
        db_table = "BillingIntent"


class RazorpayEvent(models.Model):
    id = models.TextField(primary_key=True)
    event = models.TextField()
    processed_at = models.DateTimeField(default=utcnow, **C("processedAt"))

    class Meta:
        managed = False
        db_table = "RazorpayEvent"
