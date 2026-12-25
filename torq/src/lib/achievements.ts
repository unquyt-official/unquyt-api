import type { Goals } from "@/lib/goals";
import type { DayStats } from "@/lib/tracking";

/**
 * Gamification, computed from the member's history (no extra tables):
 * badges to unlock, XP and levels, and a daily motivation line.
 */

export type Badge = {
  id: string;
  emoji: string;
  name: string;
  how: string;
  progress: number; // current count
  target: number;
  earned: boolean;
};

function longestStreak(days: DayStats[]): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = d.logged ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

const perfect = (d: DayStats, g: Goals) =>
  d.calories >= g.calories * 0.85 &&
  d.proteinG >= g.proteinG * 0.9 &&
  d.waterMl >= g.waterMl &&
  d.steps >= g.steps;

export function computeBadges(days: DayStats[], g: Goals): Badge[] {
  const count = (f: (d: DayStats) => boolean) => days.filter(f).length;
  const best = longestStreak(days);
  const defs: Omit<Badge, "earned">[] = [
    {
      id: "first",
      emoji: "🌱",
      name: "First step",
      how: "Log anything for the first time",
      progress: Math.min(
        1,
        count((d) => d.logged),
      ),
      target: 1,
    },
    {
      id: "streak3",
      emoji: "🔥",
      name: "On fire",
      how: "Log 3 days in a row",
      progress: Math.min(3, best),
      target: 3,
    },
    {
      id: "streak7",
      emoji: "⚡",
      name: "Week warrior",
      how: "Log 7 days in a row",
      progress: Math.min(7, best),
      target: 7,
    },
    {
      id: "streak21",
      emoji: "🧠",
      name: "Habit formed",
      how: "Log 21 days in a row",
      progress: Math.min(21, best),
      target: 21,
    },
    {
      id: "workouts10",
      emoji: "🏋️",
      name: "Gym regular",
      how: "Complete 10 workouts",
      progress: Math.min(
        10,
        count((d) => d.workoutDone),
      ),
      target: 10,
    },
    {
      id: "workouts50",
      emoji: "🦾",
      name: "Iron will",
      how: "Complete 50 workouts",
      progress: Math.min(
        50,
        count((d) => d.workoutDone),
      ),
      target: 50,
    },
    {
      id: "water",
      emoji: "💧",
      name: "Hydration hero",
      how: "Hit your water goal on 5 days",
      progress: Math.min(
        5,
        count((d) => d.waterMl >= g.waterMl),
      ),
      target: 5,
    },
    {
      id: "protein",
      emoji: "🥚",
      name: "Protein pro",
      how: "Hit your protein goal on 5 days",
      progress: Math.min(
        5,
        count((d) => d.proteinG >= g.proteinG * 0.9),
      ),
      target: 5,
    },
    {
      id: "steps",
      emoji: "👟",
      name: "Step master",
      how: "Walk 10,000 steps in a day",
      progress: Math.min(
        1,
        count((d) => d.steps >= 10000),
      ),
      target: 1,
    },
    {
      id: "perfect",
      emoji: "🏆",
      name: "Perfect day",
      how: "Hit all 4 goals in one day",
      progress: Math.min(
        1,
        count((d) => perfect(d, g)),
      ),
      target: 1,
    },
    {
      id: "perfect5",
      emoji: "👑",
      name: "Royalty",
      how: "Have 5 perfect days",
      progress: Math.min(
        5,
        count((d) => perfect(d, g)),
      ),
      target: 5,
    },
    {
      id: "weigh",
      emoji: "⚖️",
      name: "Know your numbers",
      how: "Weigh in on 7 days",
      progress: Math.min(
        7,
        count((d) => d.weightKg != null),
      ),
      target: 7,
    },
  ];
  return defs.map((b) => ({ ...b, earned: b.progress >= b.target }));
}

/**
 * XP: 10 per day logged, 25 per workout, 15 per goal hit, 50 per perfect day.
 * Level n needs 100·n·(n-1)/2 XP, so each level takes a little longer.
 */
export function computeLevel(days: DayStats[], g: Goals) {
  let xp = 0;
  for (const d of days) {
    if (!d.logged) continue;
    xp += 10;
    if (d.workoutDone) xp += 25;
    if (d.waterMl >= g.waterMl) xp += 15;
    if (d.proteinG >= g.proteinG * 0.9) xp += 15;
    if (d.steps >= g.steps) xp += 15;
    if (perfect(d, g)) xp += 50;
  }
  const needed = (n: number) => (100 * n * (n - 1)) / 2;
  let level = 1;
  while (xp >= needed(level + 1)) level++;
  const from = needed(level);
  const to = needed(level + 1);
  return {
    xp,
    level,
    progress: (xp - from) / (to - from),
    toNext: to - xp,
    title: levelTitle(level),
  };
}

function levelTitle(level: number): string {
  const titles = [
    "Rookie",
    "Starter",
    "Mover",
    "Grinder",
    "Athlete",
    "Beast",
    "Warrior",
    "Titan",
    "Legend",
  ];
  return titles[Math.min(titles.length - 1, level - 1)];
}

const QUOTES = [
  "Small steps every day beat big plans someday.",
  "You don't have to be extreme, just consistent.",
  "The only bad workout is the one that didn't happen.",
  "Discipline is choosing what you want most over what you want now.",
  "Your body hears everything your mind says. Make it count.",
  "Sweat now, shine later.",
  "Progress, not perfection.",
  "Strong is built one rep at a time.",
  "Drink water. Lift heavy. Sleep well. Repeat.",
  "Motivation gets you started. Habit keeps you going.",
  "Every glass, every step, every rep adds up.",
  "Show up. That's half the battle won.",
  "Fall in love with taking care of yourself.",
  "Champions are made when no one is watching.",
];

/** Same line for everyone all day; changes daily. */
export function quoteOfTheDay(date: Date): string {
  const day = Math.floor(date.getTime() / 86_400_000);
  return QUOTES[day % QUOTES.length];
}
