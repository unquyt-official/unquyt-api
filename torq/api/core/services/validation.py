"""
Business-detail checks done on the server: GSTIN (format, checksum, state),
pincode lookup (India Post), and signals used to spot duplicate gym accounts.
"""
import hashlib
import logging
import re
from dataclasses import dataclass, field

import requests
from django.conf import settings

log = logging.getLogger("torq")

GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
GST_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

# GST state codes -> state / UT name (as India Post spells them, lower-cased for matching)
GST_STATES = {
    "01": "jammu and kashmir", "02": "himachal pradesh", "03": "punjab", "04": "chandigarh",
    "05": "uttarakhand", "06": "haryana", "07": "delhi", "08": "rajasthan", "09": "uttar pradesh",
    "10": "bihar", "11": "sikkim", "12": "arunachal pradesh", "13": "nagaland", "14": "manipur",
    "15": "mizoram", "16": "tripura", "17": "meghalaya", "18": "assam", "19": "west bengal",
    "20": "jharkhand", "21": "odisha", "22": "chhattisgarh", "23": "madhya pradesh", "24": "gujarat",
    "26": "dadra and nagar haveli and daman and diu", "27": "maharashtra", "29": "karnataka",
    "30": "goa", "31": "lakshadweep", "32": "kerala", "33": "tamil nadu", "34": "puducherry",
    "35": "andaman and nicobar islands", "36": "telangana", "37": "andhra pradesh", "38": "ladakh",
    "97": "other territory",
}
STATE_ALIASES = {"orissa": "odisha", "pondicherry": "puducherry", "uttaranchal": "uttarakhand",
                 "new delhi": "delhi", "nct of delhi": "delhi", "daman and diu": "dadra and nagar haveli and daman and diu",
                 "dadra and nagar haveli": "dadra and nagar haveli and daman and diu", "jammu & kashmir": "jammu and kashmir",
                 "andaman & nicobar islands": "andaman and nicobar islands"}


def norm_state(s: str | None) -> str:
    s = re.sub(r"\s+", " ", (s or "").strip().lower().replace("&", "and"))
    return STATE_ALIASES.get(s, s)


def gstin_checksum_ok(g: str) -> bool:
    total = 0
    for i, ch in enumerate(g[:14]):
        v = GST_CHARS.index(ch) * (2 if i % 2 else 1)
        total += v // 36 + v % 36
    return GST_CHARS[(36 - total % 36) % 36] == g[14]


@dataclass
class GstinResult:
    ok: bool
    gstin: str = ""
    error: str = ""
    state: str = ""
    pan: str = ""


def check_gstin(raw: str, expected_state: str | None = None) -> GstinResult:
    g = re.sub(r"\s", "", raw or "").upper()
    if not GSTIN_RE.match(g):
        return GstinResult(False, g, "A GSTIN has 15 characters, like 27ABCDE1234F1Z5.")
    if not gstin_checksum_ok(g):
        return GstinResult(False, g, "This GSTIN isn't valid: its last character doesn't match. Check for a typo.")
    state = GST_STATES.get(g[:2])
    if not state:
        return GstinResult(False, g, f"{g[:2]} isn't a valid GST state code.")
    if expected_state and norm_state(expected_state) != state:
        return GstinResult(False, g, f"This GSTIN is registered in {state.title()}, but your pincode is in {expected_state}.")
    return GstinResult(True, g, "", state.title(), g[2:12])


@dataclass
class PincodeResult:
    ok: bool  # pincode exists
    verified: bool  # we could reach the lookup service
    pincode: str = ""
    state: str = ""
    district: str = ""
    places: list = field(default_factory=list)
    error: str = ""


def lookup_pincode(pin: str) -> PincodeResult:
    pin = re.sub(r"\D", "", pin or "")
    if not re.fullmatch(r"[1-9][0-9]{5}", pin):
        return PincodeResult(False, True, pin, error="Enter a valid 6-digit pincode.")
    url = getattr(settings, "PINCODE_API_URL", "") or "https://api.postalpincode.in/pincode/"
    try:
        r = requests.get(url + pin, timeout=4)
        data = r.json()
        first = data[0] if isinstance(data, list) and data else {}
        offices = first.get("PostOffice") or []
        if first.get("Status") != "Success" or not offices:
            return PincodeResult(False, True, pin, error="We couldn't find this pincode. Please check it.")
        return PincodeResult(
            True, True, pin,
            state=offices[0].get("State", ""),
            district=offices[0].get("District", ""),
            places=sorted({o.get(k, "") for o in offices for k in ("Name", "Block", "District", "Division", "Region") if o.get(k) and o.get(k) != "NA"}),
        )
    except (requests.RequestException, ValueError, KeyError, TypeError) as e:
        log.warning("pincode lookup failed for %s: %s", pin, e)
        return PincodeResult(True, False, pin)  # don't block signups when India Post is down


def _words(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def city_matches(city: str, pin: PincodeResult) -> bool:
    if not pin.verified or not city:
        return True
    c = _words(city)
    aliases = {"bombay": "mumbai", "bangalore": "bengaluru", "calcutta": "kolkata", "madras": "chennai",
               "gurgaon": "gurugram", "poona": "pune", "trivandrum": "thiruvananthapuram", "baroda": "vadodara"}
    c = aliases.get(c, c)
    for p in pin.places:
        w = _words(p)
        if c == w or c in w.split() or w in c or (len(c) >= 4 and c in w):
            return True
    return False


# ---------- duplicate-account signals ----------

def norm_email(email: str) -> str:
    email = (email or "").strip().lower()
    if "@" not in email:
        return email
    local, domain = email.split("@", 1)
    local = local.split("+", 1)[0]
    if domain in ("gmail.com", "googlemail.com"):
        local, domain = local.replace(".", ""), "gmail.com"
    return f"{local}@{domain}"


def norm_phone(phone: str) -> str | None:
    d = re.sub(r"\D", "", phone or "")
    return d[-10:] if len(d) >= 10 else None


def address_key(address: str, pincode: str) -> str | None:
    if not address or not pincode:
        return None
    w = [t for t in _words(address.replace(".", "")).split() if t not in {"road", "rd", "street", "st", "near", "opp", "no", "floor", "the", "and"}]
    return f"{pincode}:{' '.join(sorted(set(w)))}" if w else None


def ip_hash(ip: str) -> str | None:
    if not ip:
        return None
    return hashlib.sha256(f"{settings.SECRET_KEY}:{ip}".encode()).hexdigest()[:32]
