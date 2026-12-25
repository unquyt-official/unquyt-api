"""Vercel entry point: every request is rewritten here (see vercel.json)."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "torq_api.settings")

from torq_api.wsgi import app  # noqa: E402,F401
