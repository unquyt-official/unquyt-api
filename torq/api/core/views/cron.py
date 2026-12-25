"""Daily job (Vercel Cron, 6:15 AM IST): usage snapshots, limit alerts, monthly overage bills."""
import hmac
import os

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

from ..models import Gym
from ..services import billing, limits, platform


@csrf_exempt
def daily(request):
    secret = os.environ.get("CRON_SECRET", "")
    got = request.headers.get("Authorization", "").removeprefix("Bearer ")
    if not secret or not hmac.compare_digest(secret, got):
        return JsonResponse({"error": "unauthorized"}, status=401)
    cfg = platform.get_all()
    period = limits.period_of()
    prev = limits.period_of(limits.period_start_utc(period) - limits.DAY)
    first_of_month = limits.ist_now().day == 1
    out = {"gyms": 0, "charges": 0, "sent": 0, "errors": 0}
    for gym in Gym.objects.filter(is_demo=False):
        out["gyms"] += 1
        try:
            limits.record_members(gym, cfg)
            limits.record_ai(gym, cfg)
            if first_of_month or request.GET.get("bill") == prev:
                ch = billing.bill_overage(gym, prev)
                if ch:
                    out["charges"] += 1
                    if ch.status == "PENDING" and billing.configured():
                        billing.send_charge(ch.id)
                        out["sent"] += 1
        except Exception:  # one gym's failure must not stop the rest
            out["errors"] += 1
            import logging

            logging.getLogger("torq").exception("cron gym %s", gym.id)
    return JsonResponse(out)
