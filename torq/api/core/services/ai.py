"""
AI gateway. Every AI request in Torq goes through here:
  1. checks the person's daily token limit and the gym's monthly budget,
  2. calls the provider the Superadmin picked (Gemini by default), falling back
     to a second provider if set,
  3. records tokens used, and raises limit alerts.
Providers are plain adapters; adding one = one function. Errors are turned into
friendly messages: changing provider, model or key never crashes the app.
"""
import json
import logging
import os
import re
from dataclasses import dataclass

import requests

from ..models import AiUsage, Gym, Profile
from . import limits, platform

log = logging.getLogger("torq")


class AiError(Exception):
    def __init__(self, message: str, status: int = 503, code: str = "ai_unavailable"):
        super().__init__(message)
        self.message, self.status, self.code = message, status, code


@dataclass
class AiReply:
    text: str
    input_tokens: int
    output_tokens: int
    provider: str
    model: str


KEYS = {"gemini": "GEMINI_API_KEY", "anthropic": "ANTHROPIC_API_KEY", "openai": "OPENAI_API_KEY"}


def configured(provider: str) -> bool:
    if provider == "gemini":
        return bool(os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"))
    return bool(os.environ.get(KEYS.get(provider, ""), ""))


def _estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


# ---------- providers ----------

def _gemini(model, system, messages, max_tokens, json_schema, cfg) -> AiReply:
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    gen = {"maxOutputTokens": max_tokens}
    if json_schema:
        gen["responseMimeType"] = "application/json"
        gen["responseJsonSchema"] = json_schema
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]} for m in messages],
        "generationConfig": gen,
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    r = requests.post(url, headers={"x-goog-api-key": key}, json=body, timeout=55)
    if r.status_code == 400 and json_schema and "responseJsonSchema" in r.text:
        gen.pop("responseJsonSchema")  # older models: JSON mode only, schema stays in the prompt
        r = requests.post(url, headers={"x-goog-api-key": key}, json=body, timeout=55)
    if r.status_code >= 300:
        raise _http_error("gemini", r)
    data = r.json()
    cand = (data.get("candidates") or [{}])[0]
    text = "".join(p.get("text", "") for p in (cand.get("content") or {}).get("parts", []) if not p.get("thought"))
    usage = data.get("usageMetadata") or {}
    if not text:
        reason = cand.get("finishReason") or (data.get("promptFeedback") or {}).get("blockReason") or "empty"
        raise AiError("The AI couldn't answer that one. Try rephrasing." if reason in ("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST") else "The AI returned an empty answer. Try again.", 502, "ai_empty")
    return AiReply(text, int(usage.get("promptTokenCount", 0)),
                   int(usage.get("candidatesTokenCount", 0)) + int(usage.get("thoughtsTokenCount", 0)), "gemini", model)


def _anthropic(model, system, messages, max_tokens, json_schema, cfg) -> AiReply:
    import anthropic  # imported lazily: only needed when Claude is the chosen provider

    client = anthropic.Anthropic(timeout=55)
    try:
        res = client.beta.messages.create(
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",  # re-runs a declined request on a suitable model
            model=model,
            max_tokens=max_tokens,
            output_config={"effort": "low"},
            system=system,
            messages=[{"role": m["role"], "content": m["content"]} for m in messages],
        )
    except anthropic.AuthenticationError:
        raise AiError("The Claude API key is invalid.", 503, "ai_key")
    except anthropic.RateLimitError:
        raise AiError("The AI is busy. Try again in a minute.", 429, "ai_busy")
    except anthropic.APIError as e:
        raise AiError(f"Claude couldn't answer right now ({getattr(e, 'status_code', 'error')}).", 502)
    if res.stop_reason == "refusal":
        raise AiError("The AI couldn't help with that one.", 422, "ai_refused")
    text = "".join(b.text for b in res.content if getattr(b, "type", "") == "text")
    return AiReply(text, res.usage.input_tokens, res.usage.output_tokens, "anthropic", model)


def _openai(model, system, messages, max_tokens, json_schema, cfg) -> AiReply:
    base = (os.environ.get("OPENAI_BASE_URL") or cfg.get("openaiBaseUrl") or "https://api.openai.com/v1").rstrip("/")
    body = {"model": model, "max_tokens": max_tokens,
            "messages": [{"role": "system", "content": system}, *messages]}
    if json_schema:
        body["response_format"] = {"type": "json_object"}
    r = requests.post(f"{base}/chat/completions", headers={"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"}, json=body, timeout=55)
    if r.status_code == 400 and json_schema:
        body.pop("response_format")
        r = requests.post(f"{base}/chat/completions", headers={"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"}, json=body, timeout=55)
    if r.status_code >= 300:
        raise _http_error("openai", r)
    data = r.json()
    text = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    u = data.get("usage") or {}
    return AiReply(text, int(u.get("prompt_tokens", 0)), int(u.get("completion_tokens", 0)), "openai", model)


PROVIDERS = {"gemini": _gemini, "anthropic": _anthropic, "openai": _openai}
LABELS = {"gemini": "Google Gemini", "anthropic": "Claude", "openai": "OpenAI-compatible"}


def _http_error(provider: str, r: requests.Response) -> AiError:
    log.warning("%s HTTP %s: %s", provider, r.status_code, r.text[:300])
    name = LABELS[provider]
    if r.status_code in (401, 403):
        return AiError(f"The {name} API key is invalid or not allowed.", 503, "ai_key")
    if r.status_code == 404:
        return AiError(f"The {name} model name isn't available. Pick another model in Superadmin → Settings.", 503, "ai_model")
    if r.status_code == 429:
        return AiError("The AI is busy (rate limit). Try again in a minute.", 429, "ai_busy")
    return AiError(f"{name} couldn't answer right now. Try again.", 502)


def parse_json(text: str):
    """Lenient JSON: strips ``` fences and text around the object."""
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    try:
        return json.loads(t)
    except ValueError:
        m = re.search(r"[\[{].*[\]}]", t, re.S)
        if m:
            try:
                return json.loads(m.group(0))
            except ValueError:
                pass
    raise AiError("The AI answer wasn't in the right format. Try again.", 502, "ai_format")


# ---------- the gateway ----------

def daily_limit_for(profile: Profile, cfg: dict) -> int:
    if profile.ai_daily_token_limit is not None:
        return profile.ai_daily_token_limit
    return int(cfg["userDailyTokens"].get(profile.role, 20_000))


def complete(*, profile: Profile, gym: Gym | None, feature: str, system: str, messages: list,
             max_tokens: int = 4000, json_schema: dict | None = None) -> dict:
    cfg = platform.get_all()
    ai_cfg = cfg["ai"]
    if not ai_cfg.get("enabled", True):
        raise AiError("AI features are switched off by Torq right now.", 503, "ai_off")

    # 1. limits
    if gym and not gym.is_demo:
        ent = limits.entitlements(gym, cfg, with_usage=False)
        if not ent["canUseAi"]:
            raise AiError("AI Coach isn't included in this gym's current plan. Ask the owner to upgrade on the Billing page.", 402, "ai_plan")
        budget = ent["aiTokensMonthly"]
        used_month = limits.gym_tokens_between(gym.id, limits.period_start_utc(limits.period_of()))
        if budget and used_month >= budget and gym.overage_mode != "CHARGE":
            raise AiError("Your gym has used this month's AI allowance. It resets on the 1st, or the owner can upgrade.", 429, "ai_gym_limit")
    daily = daily_limit_for(profile, cfg)
    used_today = limits.profile_tokens_today(profile.id)
    if daily <= 0 or used_today >= daily:
        raise AiError("You've used today's AI limit. It resets at midnight.", 429, "ai_user_limit")
    prompt_est = _estimate_tokens(system) + sum(_estimate_tokens(m["content"]) for m in messages)
    max_tokens = max(256, min(max_tokens, daily - used_today))
    if prompt_est > daily - used_today + max_tokens:
        raise AiError("This request is bigger than what's left of today's AI limit.", 429, "ai_user_limit")

    if json_schema:
        system += ("\n\nReply with only a JSON object (no prose, no code fences) matching this JSON Schema:\n"
                   + json.dumps(json_schema, separators=(",", ":")))

    # 2. provider (+ fallback)
    order = [ai_cfg.get("provider") or "gemini"]
    fb = ai_cfg.get("fallbackProvider")
    if fb and fb not in order:
        order.append(fb)
    order = [p for p in order if p in PROVIDERS]
    usable = [p for p in order if configured(p)]
    if not usable:
        raise AiError("AI Coach isn't set up yet: add an API key for the chosen provider (e.g. GEMINI_API_KEY).", 503, "ai_not_configured")

    last: AiError | None = None
    for provider in usable:
        model = (ai_cfg.get("models") or {}).get(provider) or platform.DEFAULTS["ai"]["models"][provider]
        try:
            reply = PROVIDERS[provider](model, system, messages, max_tokens, json_schema, ai_cfg)
            parsed = parse_json(reply.text) if json_schema else None
        except AiError as e:
            last = e
            AiUsage.objects.create(gym_id=gym.id if gym else None, profile_id=profile.id, feature=feature,
                                   provider=provider, model=model, ok=False, error=e.message[:300])
            if e.code in ("ai_refused",):
                break
            continue
        except requests.RequestException as e:
            log.warning("%s network error: %s", provider, e)
            last = AiError(f"Couldn't reach {LABELS[provider]}. Try again.", 502)
            continue
        # 3. record usage
        AiUsage.objects.create(gym_id=gym.id if gym else None, profile_id=profile.id, feature=feature, provider=provider,
                               model=model, input_tokens=reply.input_tokens, output_tokens=reply.output_tokens)
        if gym:
            limits.record_ai(gym, cfg)
        return {"text": reply.text, "json": parsed, "provider": provider, "model": model,
                "usage": {"input": reply.input_tokens, "output": reply.output_tokens,
                          "todayUsed": used_today + reply.input_tokens + reply.output_tokens, "todayLimit": daily}}
    raise last or AiError("AI Coach couldn't answer right now. Try again.")
