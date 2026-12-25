# Torq — Product & Build Plan

> **Torq**: a white-label platform for independent (non-franchise) gyms.
> One platform, many gyms. Each gym gets its own branded portal. Owners, trainers and members each have their own login.

---

## 1. The idea in one line

Independent gyms run on WhatsApp, paper registers and Excel. Torq gives them **member management, attendance, fees, and AI-generated workout and meal plans** in one website, for a low monthly fee.

## 2. Who uses it (roles)

| Role | What they can do |
|---|---|
| **Platform Admin** (us) | Onboard gyms, manage subscriptions, see platform analytics |
| **Gym Owner / Admin** | Manage members, trainers, plans, fees, attendance, gym branding, reports |
| **Trainer** | See assigned clients, build or edit workout and meal plans, log progress |
| **Member / Client** | Log in, see their plan, log workouts, meals, weight and photos, pay fees, check in |

## 3. Plan chart

```mermaid
flowchart TD
    A[Phase 0<br/>Foundation & Setup] --> B[Phase 1<br/>Auth & Multi-Gym Core]
    B --> C[Phase 2<br/>Member Management CRUD]
    C --> D[Phase 3<br/>Workout Planner & Logging]
    C --> E[Phase 4<br/>Meal Planner & Logging]
    D --> F[Phase 5<br/>AI Coach: auto-generate plans]
    E --> F
    C --> G[Phase 6<br/>Attendance, Fees & Payments]
    F --> H[Phase 7<br/>Dashboards & Progress Analytics]
    G --> H
    H --> I[Phase 8<br/>Polish, PWA, Deploy & Pilot Gym]
    I --> J[Phase 9<br/>Go-to-market & SaaS Billing]
    J --> K[Phase 10<br/>Django API, Superadmin & Limits]
```

## 4. Phases in detail

| # | Phase | Key deliverables | Done when… |
|---|---|---|---|
| **0** ✅ | **Foundation** | Next.js + TypeScript project, Tailwind + shadcn/ui, Prisma + Supabase, ESLint/Prettier, git repo, `.env` setup | App runs locally at `localhost:3000` |
| **1** ✅ | **Auth & multi-gym core** | Login/signup (email + password, OTP later), roles (Owner/Trainer/Member), each gym has its own data (`gymId` on every record), gym onboarding flow | Two test gyms can't see each other's data |
| **2** ✅ | **Member management** | Add / edit / delete / search members; profile (age, height, weight, goal, injuries, diet preference); membership plans (monthly/quarterly/yearly); assign a trainer; invite a member to log in | Owner can manage 100+ members smoothly |
| **3** ✅ | **Workout planner** | Exercise library (name, muscle group, video/GIF link); weekly plan builder (days → exercises → sets/reps/weight); templates; member logs sets done; history | Member opens "Today's Workout" and logs it |
| **4** ✅ | **Meal planner** | Food database (Indian foods first: roti, dal, paneer, etc.) with calories and macros; daily meal plan builder (breakfast/lunch/dinner/snacks); veg/non-veg/egg/Jain filters; member logs meals and water | Member sees their daily calorie and macro target vs actual |
| **5** ✅ | **AI Coach** ⭐ | One click generates a workout and meal plan from the member's goal, level, diet, budget and injuries; trainer reviews and edits before assigning; "Ask the coach" chat for members | Trainer creates a personalized plan in under 1 minute |
| **6** ✅ | **Attendance, fees & payments** | QR check-in at the gym desk; fee due dates; automatic reminders (WhatsApp/SMS/email); online payment (Razorpay/UPI); invoices | Owner sees who's due and who paid this month |
| **7** ✅ | **Dashboards & progress** | Owner: active members, revenue, renewals due, churn risk. Member: weight chart, body measurements, progress photos, streaks | Each role has a useful home screen |
| **8** 🟡 | **Polish & launch** | Mobile-first UI, installable PWA, gym branding (logo/colours/subdomain), deploy (Vercel + managed Postgres), backups, pilot with 1–2 local gyms | A real gym uses it daily for 2 weeks |
| **9** 🟡 | **Go-to-market** | Pricing tiers, SaaS subscription billing for gyms, landing page, demo gym, referral offer | First paying gyms |
| **10** 🟡 | **Own backend & control** | Django API on Vercel (own logins, no Supabase Auth), Superadmin portal, per-gym limits and overage billing, per-person AI token limits, switchable AI provider (Gemini default), idempotent Razorpay, GSTIN/pincode checks and duplicate-trial detection, alert emails, loaders | Superadmin controls every gym's usage; next: move remaining gym features into the API |

## 5. Suggested tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend + backend | **Next.js 16 (App Router) + TypeScript** | One codebase, fast, SEO for landing page |
| UI | **Tailwind CSS + shadcn/ui** | Clean, mobile-friendly, fast to build |
| Database | **Supabase PostgreSQL + Prisma 6 ORM** | Relational data (gyms → members → plans → logs) |
| Auth | **Supabase Auth** with role-based access | Built into Supabase; email + phone OTP |
| AI | **Claude API** | Plan generation, coaching chat |
| Payments | **Razorpay** (UPI, cards) | Standard for India |
| Notifications | WhatsApp Business API / SMS / email | Gyms already live on WhatsApp |
| Hosting | **Vercel** + **Supabase** | Free tier for MVP, scales later |

## 6. Core data model (first draft)

```
Gym ──< User (role: OWNER | TRAINER | MEMBER)
Gym ──< MembershipPlan
User(Member) ──< Membership (plan, startDate, endDate, status)
User(Member) ──< Payment
User(Member) ──< Attendance
User(Member) ──< WorkoutPlan ──< WorkoutDay ──< PlannedExercise >── Exercise
User(Member) ──< WorkoutLog ──< SetLog
User(Member) ──< MealPlan ──< Meal ──< MealItem >── Food
User(Member) ──< MealLog
User(Member) ──< BodyMetric (weight, measurements, photo)
```

## 7. MVP scope (what we build first)

**In the MVP:** Phases 0–4, plus a basic version of Phase 5 (AI plan generation) and Phase 6 (manual fee tracking and QR check-in).

**After the MVP:** online payments, WhatsApp automation, progress photos, native mobile apps, a marketplace for diet-plan templates.

## 8. Business model (draft)

| Tier | Price (suggested) | Includes |
|---|---|---|
| Starter | ₹999 / month | Up to 100 members, CRUD, attendance, fee tracking |
| Pro | ₹2,499 / month | Unlimited members, workout and meal planner, AI Coach |
| Premium | ₹4,999 / month | Custom branding/domain, WhatsApp automation, online payments |

Extra: one-time setup fee; 14-day free trial; first 10 local gyms at a discount in exchange for feedback.

## 9. Folder layout (after Phase 0)

```
Entrepreneur/
├── PLAN.md
└── torq/
    ├── prisma/schema.prisma
    ├── src/app/(auth)/        login, signup
    ├── src/app/(owner)/       owner dashboard, members, fees
    ├── src/app/(trainer)/     clients, plan builder
    ├── src/app/(member)/      today, workouts, meals, progress
    ├── src/components/
    └── src/lib/               db, auth, ai
```

---

*Status: Phases 0–7 complete. Phase 10 is built: a Django API (torq/api) now handles logins, signup checks, limits, AI, billing, Superadmin and alerts; the gym features (members, plans, fees...) still run in Next.js and move to the API next. Phases 8 and 9 are built: installable app, gym branding, deploy setup (torq/DEPLOY.md), Torq plans (Starter ₹999 / Pro ₹1,999 / Elite ₹3,499, 14-day trial), Razorpay subscription billing, plan limits, gym-to-gym referrals, a one-click demo gym, an /admin page and landing-page pricing. Still needed from you: Vercel and Razorpay accounts, then the pilot gym and the first paying gyms. AI Coach needs GEMINI_API_KEY in the API.*
