from django.http import JsonResponse
from django.urls import path

from core.views import auth, cron, gyms, superadmin as sa


def health(_request):
    return JsonResponse({"ok": True, "service": "torq-api"})


urlpatterns = [
    path("", health),
    path("health", health),
    # sessions
    path("v1/auth/login", auth.login),
    path("v1/auth/register-gym", auth.register_gym),
    path("v1/auth/me", auth.me),
    path("v1/auth/change-password", auth.change_password),
    path("v1/auth/logout-all", auth.logout_all),
    path("v1/validate/pincode", auth.pincode),
    path("v1/validate/gstin", auth.gstin),
    # internal (Next.js server only)
    path("v1/internal/logins", auth.internal_create_login),
    path("v1/internal/logins/<uuid:user_id>", auth.internal_login),
    path("v1/internal/demo-session", auth.internal_demo_session),
    # gyms, usage, AI, billing
    path("v1/gyms/<uuid:gym_id>/entitlements", gyms.entitlements),
    path("v1/gyms/<uuid:gym_id>/member-limit", gyms.member_limit),
    path("v1/gyms/<uuid:gym_id>/members-changed", gyms.members_changed),
    path("v1/ai/complete", gyms.ai_complete),
    path("v1/billing/subscribe", gyms.subscribe),
    path("v1/billing/cancel", gyms.cancel),
    path("v1/billing/charges", gyms.my_charges),
    path("v1/razorpay/webhook", gyms.razorpay_webhook),
    path("v1/cron/daily", cron.daily),
    # superadmin
    path("v1/superadmin/overview", sa.overview),
    path("v1/superadmin/gyms", sa.gyms),
    path("v1/superadmin/gyms/<uuid:gym_id>", sa.gym_detail),
    path("v1/superadmin/gyms/<uuid:gym_id>/charges", sa.gym_charge),
    path("v1/superadmin/charges/<uuid:charge_id>", sa.charge_action),
    path("v1/superadmin/profiles/<uuid:profile_id>", sa.profile_limits),
    path("v1/superadmin/profiles/<uuid:profile_id>/reset-password", sa.reset_password),
    path("v1/superadmin/settings", sa.settings_view),
    path("v1/superadmin/ai-test", sa.ai_test),
    path("v1/superadmin/alerts", sa.alerts_view),
]
