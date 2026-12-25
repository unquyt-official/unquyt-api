"""Fast checks that need no database:  python manage.py test core.tests.test_pure"""
from django.test import SimpleTestCase

from core.services import ai, platform
from core.services import validation as v


def with_check(first14: str) -> str:
    total = 0
    for i, ch in enumerate(first14):
        x = v.GST_CHARS.index(ch) * (2 if i % 2 else 1)
        total += x // 36 + x % 36
    return first14 + v.GST_CHARS[(36 - total % 36) % 36]


class Gstin(SimpleTestCase):
    def test_known_valid(self):
        self.assertTrue(v.check_gstin("27AAPFU0939F1ZV").ok)

    def test_checksum_typo(self):
        r = v.check_gstin("27AAPFU0939F1ZX")
        self.assertFalse(r.ok)
        self.assertIn("last character", r.error)

    def test_format(self):
        self.assertFalse(v.check_gstin("27AAPFU0939").ok)

    def test_state_must_match_pincode(self):
        g = with_check("29ABCDE1234F1Z")
        self.assertTrue(v.check_gstin(g, "Karnataka").ok)
        r = v.check_gstin(g, "Maharashtra")
        self.assertFalse(r.ok)
        self.assertIn("Karnataka", r.error)

    def test_pan_extracted(self):
        self.assertEqual(v.check_gstin(" 27aapfu0939f1zv ").pan, "AAPFU0939F")


class Signals(SimpleTestCase):
    def test_gmail_normalised(self):
        self.assertEqual(v.norm_email("Ra.Vi+gym@GoogleMail.com"), "ravi@gmail.com")
        self.assertEqual(v.norm_email("ravi+x@outlook.com"), "ravi@outlook.com")

    def test_phone(self):
        self.assertEqual(v.norm_phone("+91 98765-43210"), "9876543210")
        self.assertIsNone(v.norm_phone("12345"))

    def test_address_key_order_insensitive(self):
        self.assertEqual(v.address_key("12 MG Road, Kothrud", "411038"), v.address_key("Kothrud, 12 M.G. Rd", "411038"))

    def test_city_match(self):
        pin = v.PincodeResult(True, True, "411038", "Maharashtra", "Pune", ["Kothrud", "Pune", "Pune City"])
        self.assertTrue(v.city_matches("pune", pin))
        self.assertTrue(v.city_matches("Poona", pin))
        self.assertFalse(v.city_matches("Nagpur", pin))
        self.assertTrue(v.city_matches("Nagpur", v.PincodeResult(True, False)))  # service down: don't block


class AiParsing(SimpleTestCase):
    def test_fenced_json(self):
        self.assertEqual(ai.parse_json('```json\n{"a": 1}\n```'), {"a": 1})

    def test_prose_around_json(self):
        self.assertEqual(ai.parse_json('Sure! {"a": [1, 2]} Hope that helps'), {"a": [1, 2]})

    def test_garbage(self):
        with self.assertRaises(ai.AiError):
            ai.parse_json("no json here")


class Settings(SimpleTestCase):
    def test_merge_keeps_new_defaults(self):
        merged = platform._merge(platform.DEFAULTS["ai"], {"provider": "anthropic", "models": {"gemini": "x"}})
        self.assertEqual(merged["provider"], "anthropic")
        self.assertEqual(merged["models"]["gemini"], "x")
        self.assertEqual(merged["models"]["openai"], platform.DEFAULTS["ai"]["models"]["openai"])
