import "server-only";

import { randomBytes } from "node:crypto";

import { FOOD_PRESETS } from "@/lib/foods";
import { presetItem } from "@/lib/meal-shared";
import { addDays, membershipEndDate, todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { api, isApiConfigured } from "@/lib/api";
import { weekdayOf } from "@/lib/workouts";

/**
 * The public demo gym. Visitors log in with one click as its owner, trainer
 * or member. It's rebuilt from scratch every day (and from /admin), so
 * whatever visitors change disappears.
 */
export const DEMO_SLUG = "torq-demo-gym";
export const DEMO_ACCOUNTS = {
  OWNER: { email: "demo-owner@torq.dev", name: "Rohan Mehta" },
  TRAINER: { email: "demo-trainer@torq.dev", name: "Sneha Kulkarni" },
  MEMBER: { email: "demo-member@torq.dev", name: "Arjun Nair" },
} as const;
export type DemoRole = keyof typeof DEMO_ACCOUNTS;

export const isDemoEmail = (email?: string | null) =>
  !!email && Object.values(DEMO_ACCOUNTS).some((a) => a.email === email);

const OTHER_MEMBERS = [
  "Priya Sharma",
  "Vikram Singh",
  "Ananya Iyer",
  "Karan Patel",
  "Meera Joshi",
  "Aditya Rao",
  "Neha Gupta",
  "Rahul Verma",
  "Pooja Desai",
  "Siddharth Menon",
  "Kavya Reddy",
  "Aman Khan",
  "Ishita Bose",
  "Nikhil Jain",
];

/** Small deterministic pseudo-random numbers, so the demo looks the same each day. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/**
 * Demo logins exist in the Torq API with an unguessable random password that
 * nobody uses: visitors get a session from /v1/internal/demo-session instead.
 */
async function ensureAuthUsers() {
  if (!isApiConfigured())
    throw new Error("The demo needs API_URL and INTERNAL_API_KEY in .env.");
  const ids = {} as Record<DemoRole, string>;
  for (const [role, acc] of Object.entries(DEMO_ACCOUNTS) as [
    DemoRole,
    (typeof DEMO_ACCOUNTS)[DemoRole],
  ][]) {
    const existing = await prisma.authUser.findUnique({
      where: { email: acc.email },
      select: { id: true },
    });
    if (existing) {
      ids[role] = existing.id;
      continue;
    }
    const res = await api<{ userId: string }>("/v1/internal/logins", {
      as: "internal",
      body: {
        email: acc.email,
        password: randomBytes(24).toString("base64url"),
      },
    });
    if (!res.ok) throw new Error(`Couldn't create ${acc.email}: ${res.error}`);
    ids[role] = res.userId;
  }
  return ids;
}

/** Deletes and rebuilds the demo gym with realistic sample data. */
export async function resetDemoGym() {
  const userIds = await ensureAuthUsers();
  const today = todayIST();
  const rand = rng(42);

  const old = await prisma.gym.findUnique({ where: { slug: DEMO_SLUG } });
  if (old) {
    // Rows that point at plans/exercises without cascading go first.
    await prisma.membership.deleteMany({ where: { gymId: old.id } });
    await prisma.workoutPlan.deleteMany({ where: { gymId: old.id } });
    await prisma.gym.delete({ where: { id: old.id } });
  }
  // Demo logins may have been attached to a profile elsewhere; free them.
  await prisma.profile.deleteMany({
    where: { userId: { in: Object.values(userIds) } },
  });

  const gym = await prisma.gym.create({
    data: {
      name: "Torq Demo Gym",
      slug: DEMO_SLUG,
      city: "Pune",
      phone: "9876543210",
      address: "FC Road, Shivajinagar",
      isDemo: true,
      saasPlan: "ELITE",
      subStatus: "ACTIVE",
      upiId: "torqdemo@okaxis",
      graceDays: 3,
      brandAccent: "ember",
      sweptOn: today,
    },
  });
  const gymId = gym.id;

  const [owner, trainer] = await Promise.all([
    prisma.profile.create({
      data: {
        gymId,
        userId: userIds.OWNER,
        role: "OWNER",
        fullName: DEMO_ACCOUNTS.OWNER.name,
        email: DEMO_ACCOUNTS.OWNER.email,
        phone: "9876543210",
      },
    }),
    prisma.profile.create({
      data: {
        gymId,
        userId: userIds.TRAINER,
        role: "TRAINER",
        fullName: DEMO_ACCOUNTS.TRAINER.name,
        email: DEMO_ACCOUNTS.TRAINER.email,
        phone: "9876500001",
      },
    }),
  ]);

  const [monthly, quarterly, yearly] = await Promise.all([
    prisma.membershipPlan.create({
      data: { gymId, name: "Monthly", durationMonths: 1, priceInr: 1500 },
    }),
    prisma.membershipPlan.create({
      data: {
        gymId,
        name: "Quarterly",
        durationMonths: 3,
        priceInr: 4000,
        description: "Save ₹500",
      },
    }),
    prisma.membershipPlan.create({
      data: {
        gymId,
        name: "Yearly",
        durationMonths: 12,
        priceInr: 14000,
        description: "Best value",
      },
    }),
  ]);
  const plans = [monthly, quarterly, yearly];

  await prisma.offer.create({
    data: {
      gymId,
      name: "New Year Fit Start",
      description: "20% off any plan for new members",
      discountType: "PCT",
      discountValue: 20,
      planIds: [],
      startsOn: addDays(today, -5),
      endsOn: addDays(today, 25),
    },
  });

  const member = await prisma.profile.create({
    data: {
      gymId,
      userId: userIds.MEMBER,
      role: "MEMBER",
      fullName: DEMO_ACCOUNTS.MEMBER.name,
      email: DEMO_ACCOUNTS.MEMBER.email,
      phone: "9876500002",
      trainerId: trainer.id,
      gender: "MALE",
      heightCm: 176,
      weightKg: 82,
      goal: "FAT_LOSS",
      dietPreference: "VEG",
      dateOfBirth: new Date("1995-06-14"),
    },
  });
  const others = await Promise.all(
    OTHER_MEMBERS.map((fullName, i) =>
      prisma.profile.create({
        data: {
          gymId,
          role: "MEMBER",
          fullName,
          phone: `98765${String(10010 + i).slice(-5)}`,
          trainerId: i % 2 ? trainer.id : null,
          gender: i % 2 ? "MALE" : "FEMALE",
        },
      }),
    ),
  );
  const everyone = [member, ...others];

  // Memberships: spread over 6 months so revenue charts have history; a few unpaid / expiring.
  let invoice = 0;
  for (const [i, m] of everyone.entries()) {
    const plan = plans[i % 3 === 2 ? 1 : i % 5 === 4 ? 2 : 0];
    const start =
      i === 0
        ? addDays(today, -20)
        : i === 3
          ? addDays(today, -28) // expiring in a couple of days
          : addDays(today, -Math.floor(rand() * 25));
    const unpaid = i === 5 || i === 9;
    const paidAt = unpaid ? null : start;
    // Earlier renewals, for revenue history.
    for (let back = 1; back <= 5; back++) {
      const s = addDays(start, -30 * plan.durationMonths * back);
      if (s < addDays(today, -185)) break;
      await prisma.membership.create({
        data: {
          gymId,
          memberId: m.id,
          planId: plan.id,
          startDate: s,
          endDate: membershipEndDate(s, plan.durationMonths),
          status: "EXPIRED",
          listPriceInr: plan.priceInr,
          pricePaidInr: plan.priceInr,
          paidAt: s,
          paymentMethod: back % 2 ? "UPI" : "CASH",
          invoiceNo: ++invoice,
        },
      });
    }
    await prisma.membership.create({
      data: {
        gymId,
        memberId: m.id,
        planId: plan.id,
        startDate: start,
        endDate: membershipEndDate(start, plan.durationMonths),
        listPriceInr: plan.priceInr,
        pricePaidInr: plan.priceInr,
        paidAt,
        paymentMethod: paidAt ? "UPI" : null,
        invoiceNo: paidAt ? ++invoice : null,
        paymentClaimedAt: i === 5 ? addDays(today, 0) : null,
      },
    });
  }
  await prisma.gym.update({
    where: { id: gymId },
    data: { invoiceSeq: invoice },
  });

  // Check-ins for the last 14 days (a couple of members have gone quiet: churn risk).
  const checkIns: { gymId: string; memberId: string; date: Date; at: Date }[] =
    [];
  for (let d = 13; d >= 0; d--) {
    const date = addDays(today, -d);
    for (const [i, m] of everyone.entries()) {
      if (i === 7 || i === 11) continue; // quiet members
      if (i !== 0 && rand() < 0.45) continue;
      const at = new Date(
        date.getTime() + (6 * 60 + Math.floor(rand() * 600) - 330) * 60_000,
      );
      checkIns.push({ gymId, memberId: m.id, date, at });
    }
  }
  await prisma.checkIn.createMany({ data: checkIns });

  // The demo member's progress: weight trend, daily logs, measurements.
  const logs = [];
  for (let d = 27; d >= 0; d--) {
    logs.push({
      gymId,
      memberId: member.id,
      date: addDays(today, -d),
      weightKg:
        d % 2
          ? null
          : Math.round((82 - (27 - d) * 0.1 + (rand() - 0.5) * 0.4) * 10) / 10,
      waterMl: 1500 + Math.floor(rand() * 8) * 250,
      steps: 4000 + Math.floor(rand() * 7000),
      workoutDone: d > 0 && rand() > 0.3,
      energy: 3 + Math.floor(rand() * 3),
    });
  }
  await prisma.dailyLog.createMany({ data: logs });
  await prisma.bodyMeasurement.createMany({
    data: [
      {
        gymId,
        memberId: member.id,
        date: addDays(today, -28),
        waistCm: 94,
        chestCm: 102,
        armCm: 34,
        bodyFatPct: 24,
      },
      {
        gymId,
        memberId: member.id,
        date: addDays(today, -1),
        waistCm: 90,
        chestCm: 101,
        armCm: 34.5,
        bodyFatPct: 22,
      },
    ],
  });

  // Workout plan from Torq's first built-in template, assigned by the trainer.
  const template = await prisma.workoutPlan.findFirst({
    where: { isTemplate: true, gymId: null },
    orderBy: { name: "asc" },
    include: { days: { include: { exercises: true } } },
  });
  if (template) {
    const todayWd = weekdayOf(today);
    await prisma.workoutPlan.create({
      data: {
        gymId,
        memberId: member.id,
        name: template.name,
        notes: "Focus on form first. Add 2.5 kg when all sets feel easy.",
        days: {
          create: template.days.map((d, idx) => ({
            // Make sure "today" has a workout in the demo.
            weekday:
              idx === 0
                ? todayWd
                : d.weekday === todayWd
                  ? template.days[0].weekday
                  : d.weekday,
            title: d.title,
            exercises: {
              create: d.exercises.map((e) => ({
                exerciseId: e.exerciseId,
                order: e.order,
                sets: e.sets,
                reps: e.reps,
                weightKg: e.weightKg,
                restSec: e.restSec,
                notes: e.notes,
              })),
            },
          })),
        },
      },
    });
  }

  // A simple vegetarian meal plan.
  const veg = FOOD_PRESETS.filter((f) => f.diet.includes("veg"));
  const pick = (n: number) => veg[n % veg.length].name;
  const items = [
    presetItem("BREAKFAST", pick(0)),
    presetItem("BREAKFAST", pick(5)),
    presetItem("LUNCH", pick(10)),
    presetItem("LUNCH", pick(15)),
    presetItem("SNACK", pick(20)),
    presetItem("DINNER", pick(25)),
    presetItem("DINNER", pick(30)),
  ];
  await prisma.mealPlan.create({
    data: {
      gymId,
      memberId: member.id,
      name: "Veg fat-loss plan",
      items: { create: items.map((it, order) => ({ ...it, order })) },
    },
  });

  await prisma.notification.create({
    data: {
      gymId,
      recipientId: owner.id,
      kind: "billing",
      title: "Welcome to the Torq demo",
      body: "Look around freely. Everything resets every day.",
    },
  });
  return gymId;
}

/** Creates the demo gym if it doesn't exist yet. */
export async function ensureDemoGym() {
  const gym = await prisma.gym.findUnique({
    where: { slug: DEMO_SLUG },
    select: { id: true },
  });
  return gym?.id ?? resetDemoGym();
}
