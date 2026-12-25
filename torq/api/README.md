# Torq API (Django)

The backend for logins, gym signup checks, plan limits, the AI gateway, Razorpay billing,
the Superadmin portal and alerts. The Next.js app in `../` calls it server-side.

```
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python manage.py runserver 127.0.0.1:8000     # reads ../.env
.venv\Scripts\python manage.py test core.tests.test_pure     # fast unit tests
.venv\Scripts\python manage.py createsuperadmin you@example.com
```

- **Schema:** Prisma (`../prisma/schema.prisma`) owns the database. Models here are
  `managed = False`; never run `manage.py migrate`.
- **Auth:** `/v1/auth/*` issues an HS256 session JWT (`AUTH_JWT_SECRET`), stored by the
  web app in the `torq_session` cookie. `/v1/internal/*` needs `X-Internal-Key`.
- **AI:** `core/services/ai.py`. Provider, models and fallback are chosen in
  Superadmin → Settings; keys come from the environment.
- **Billing:** `core/services/billing.py` (idempotent checkout, webhooks, payment links).
- **Deploy:** see `../DEPLOY.md` (Vercel project with Root Directory `torq/api`).
