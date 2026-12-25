"""
Platform settings the Superadmin controls. Stored as JSON rows in PlatformSetting;
anything missing falls back to DEFAULTS, so a new key never breaks old data.
"""
import copy

from django.db import IntegrityError

from ..models import PlatformSetting, utcnow

DEFAULTS = {
    "plans": {
        # members: active member cap (None = unlimited); aiTokensMonthly: gym-wide AI budget
        "STARTER": {"name": "Starter", "monthlyInr": 999, "members": 75, "ai": False, "aiTokensMonthly": 0},
        "PRO": {"name": "Pro", "monthlyInr": 1999, "members": 300, "ai": True, "aiTokensMonthly": 2_000_000},
        "ELITE": {"name": "Elite", "monthlyInr": 3499, "members": None, "ai": True, "aiTokensMonthly": 6_000_000},
    },
    # AI tokens one person may use per day, by role (Profile.aiDailyTokenLimit overrides)
    "userDailyTokens": {"MEMBER": 20_000, "TRAINER": 150_000, "OWNER": 100_000, "PLATFORM_ADMIN": 500_000},
    "overage": {
        "memberPaise": 1000,  # ₹10 per extra active member per month
        "tokenPaisePer1k": 5,  # ₹0.05 per extra 1,000 AI tokens
        "minChargePaise": 10000,  # don't bill less than ₹100; it rolls into next month's check
    },
    "alerts": {"thresholds": [80, 100], "emails": []},  # emails: extra recipients
    "ai": {
        "provider": "gemini",  # gemini | anthropic | openai (any OpenAI-compatible API)
        "fallbackProvider": "",  # tried when the main provider fails or has no key
        "models": {
            "gemini": "gemini-flash-latest",
            "anthropic": "claude-opus-5-6",
            "openai": "gpt-4.1-mini",
        },
        "openaiBaseUrl": "https://api.openai.com/v1",
        "enabled": True,
    },
    "signup": {"blockDuplicateTrials": True, "trialDays": 14, "referredTrialDays": 30},
}


def _merge(base, over):
    if isinstance(base, dict) and isinstance(over, dict):
        out = dict(base)
        for k, v in over.items():
            out[k] = _merge(base.get(k), v) if k in base else v
        return out
    return copy.deepcopy(over) if over is not None else copy.deepcopy(base)


def get_all() -> dict:
    stored = {r.key: r.value for r in PlatformSetting.objects.all()}
    return {k: _merge(v, stored.get(k)) for k, v in DEFAULTS.items()}


def get(key: str) -> dict:
    row = PlatformSetting.objects.filter(key=key).first()
    return _merge(DEFAULTS[key], row.value if row else None)


def put(key: str, value: dict) -> dict:
    if key not in DEFAULTS:
        raise KeyError(key)
    merged = _merge(get(key), value)  # a partial save keeps the other stored values
    try:
        PlatformSetting.objects.update_or_create(key=key, defaults={"value": merged, "updated_at": utcnow()})
    except IntegrityError:  # raced with another save
        PlatformSetting.objects.filter(key=key).update(value=merged, updated_at=utcnow())
    return merged
