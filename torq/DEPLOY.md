# Putting Torq online

Torq is two apps in one repository, both hosted on **Vercel**, sharing one **Postgres** database:

| App | Folder | What it does |
| --- | --- | --- |
| **Web** (Next.js) | `torq/` | Every screen gyms, trainers and members use. Reads gym data directly. |
| **API** (Django) | `torq/api/` | Logins and sessions, gym signup checks, plan limits, AI gateway, Razorpay billing, Superadmin, alerts. |

The database can be **any Postgres** (Supabase, Neon, AWS RDS…). Supabase is now only a database host; Torq no longer uses Supabase logins, so moving to another Postgres means changing `DATABASE_URL` and `DIRECT_URL`.

## 1. Before you start

- **GitHub** account with this repository pushed to it (private is fine).
- **Vercel** account (sign in with GitHub). Hobby is fine for testing; use **Pro** once gyms pay you (Hobby is non-commercial only).
- Your Postgres database (today: the Supabase project `torq`, Mumbai).

## 2. Database connection

Serverless apps open many short connections, so use a **transaction pooler** in production.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Transaction pooler (Supabase: port **6543**) ending in `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | Session/direct connection (Supabase: port **5432**). Only used for migrations. |

Prisma (in the web app) owns the database schema; migrations run automatically on each web deploy. The API maps the same tables and never runs Django migrations.

## 3. Generate the shared secrets

Make three long random strings (for example run `python -c "import secrets; print(secrets.token_urlsafe(48))"` three times):

- `AUTH_JWT_SECRET`: signs login sessions. **Same value in both projects.**
- `INTERNAL_API_KEY`: lets the web server call the API. **Same value in both projects.**
- `CRON_SECRET`: protects the daily jobs.

Use **different** values from your local `.env`.

## 4. Create the API project (Django)

1. Vercel → **Add New → Project** → import the repository.
2. **Root Directory:** `torq/api`. Vercel detects Python from `requirements.txt`; `vercel.json` sends every request to Django and runs the daily job at 6:15 AM IST.
3. Environment variables:

| Variable | Value | Required |
| --- | --- | --- |
| `DATABASE_URL` | Section 2 | Yes |
| `AUTH_JWT_SECRET`, `INTERNAL_API_KEY`, `CRON_SECRET` | Section 3 | Yes |
| `DJANGO_SECRET_KEY` | Another long random string | Yes |
| `DJANGO_ALLOWED_HOSTS` | `.vercel.app` plus your API domain, comma-separated | Yes |
| `APP_URL` | The web app's address (used in alert emails) | Yes |
| `GEMINI_API_KEY` | aistudio.google.com/apikey | For AI (default provider) |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Only if you switch provider in Superadmin | Optional |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Section 6 | To bill gyms |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` **or** `RESEND_API_KEY`, plus `EMAIL_FROM` | Section 7 | For alert emails |
| `ALERT_EMAIL_TO` | Extra alert recipients | Optional |

4. **Deploy**, then open `https://<api address>/health`. It should say `{"ok": true}`.

## 5. Create the web project (Next.js)

1. Vercel → **Add New → Project** → same repository, **Root Directory:** `torq`.
2. Environment variables:

| Variable | Value | Required |
| --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Section 2 | Yes |
| `AUTH_JWT_SECRET`, `INTERNAL_API_KEY`, `CRON_SECRET` | Section 3 (same values as the API) | Yes |
| `API_URL` | The API project's address, e.g. `https://torq-api.vercel.app` | Yes |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE`, `WHATSAPP_TEMPLATE_LANG` | Your WhatsApp Business provider | Optional |

3. **Deploy.** The web app's own daily job (`/api/cron/daily`, 6:00 AM IST) handles fees, grace periods and the demo gym reset.

Type secrets straight into Vercel. Never paste them into chat or commit them.

### Create your Superadmin login

On your computer, in `torq/api` (with the production `DATABASE_URL` in `torq/.env`, or exported in the terminal):

```
.venv\Scripts\python manage.py createsuperadmin you@yourcompany.in
```

It asks for the password twice (it's never shown or saved in history). Sign in at `/login`; you land on `/superadmin`.

## 6. Razorpay (gyms paying Torq)

1. Razorpay → finish business verification, and check **Subscriptions** and **Payment Links** are enabled.
2. **Account & Settings → API Keys**: start with **test mode** keys (`rzp_test_…`).
3. **Webhooks → Add**: URL `https://<api address>/v1/razorpay/webhook`, events `subscription.*` and `payment_link.paid`, `payment_link.cancelled`, `payment_link.expired`, and a secret you choose.
4. Put the keys and the webhook secret in the **API** project.

Duplicate payments are prevented three ways: each checkout click carries an idempotency key and the gym is locked while a checkout is created (an unpaid checkout for the same plan is reused); each webhook event is applied once (by `X-Razorpay-Event-Id`); and payment ids and payment links (our charge id is the Razorpay `reference_id`) are unique.

Usage bills: gyms set to **"bill the extra"** in Superadmin are billed on the 1st for the month before, by Razorpay payment link (SMS/email + in the app).

## 7. Alert emails

Alerts (limits crossed, overage bills, payments, failed payments, possible duplicate signups) always appear in **Superadmin → Alerts**. To also get emails, set **either**:

- **Gmail SMTP** (free): `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_HOST_USER=<gmail>`, `EMAIL_HOST_PASSWORD=<an app password>` (Google Account → Security → App passwords), or
- **Resend** (free tier): `RESEND_API_KEY`, with `EMAIL_FROM` on a domain you verified there.

Emails go to every Superadmin login, plus `ALERT_EMAIL_TO` and the extra recipients in Superadmin → Settings.

## 8. Your own domain (optional)

Vercel → Project → **Settings → Domains** → add e.g. `app.torq.in`, and follow the DNS instructions from your domain seller. Give the API its own subdomain too (e.g. `api.torq.in`): then update `API_URL` (web), `DJANGO_ALLOWED_HOSTS` and `APP_URL` (API), and the Razorpay webhook URL.

Each gym's sign-up page is already at `/join/<gym-slug>`. Separate addresses per gym (`powerhouse.torq.in`) need a domain with a wildcard record; that can come after the pilot.

## 9. Backups

- **Supabase Pro** (about $25/month) keeps **daily backups for 7 days** that you can restore from the dashboard. Switch to Pro before a real gym relies on Torq.
- On the **Free** plan, take your own copy at least weekly from a computer with PostgreSQL tools installed:

  ```sh
  pg_dump "$DIRECT_URL" --no-owner --format=custom --file=torq-$(date +%F).dump
  ```

  Keep these files somewhere safe (not in the repository: they contain member data).

## 10. Check it works

After the first deploy, on your phone:

- [ ] Open the address, log in as an owner, and see the Overview.
- [ ] **Add to Home screen** (Chrome menu on Android, Share button on iPhone Safari). Torq opens full-screen with its own icon.
- [ ] Settings → Branding: upload the gym logo and pick a colour; it shows in the header and on `/join/<slug>`.
- [ ] Print the check-in poster (Check-in page) and scan it with a member's phone.
- [ ] Add a membership as "Not paid yet", pay by UPI as the member, then **Mark paid** as the owner and open the invoice.
- [ ] Turn on airplane mode briefly: an "offline" bar appears, and the page finishes loading when signal returns.

## 11. Pilot with a gym

1. Create the gym's owner account and gym (your sign-up flow), then fill in **Settings**: UPI ID, GSTIN if any, logo, colour, grace days.
2. Add membership plans and the gym's trainers.
3. Import or add the first 10–20 members; give them the join link or create their logins.
4. Print and stick up the check-in poster.
5. Check in with the owner after week 1 and week 4: what do they use, what's missing, would they pay?
