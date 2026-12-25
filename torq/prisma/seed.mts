/**
 * Seeds Torq's built-in exercise library and workout templates.
 * Idempotent: safe to run any number of times (upserts by stable `key`).
 *
 *   npm run db:seed
 */
import "dotenv/config";
import prismaPkg from "@prisma/client";

const { PrismaClient } = prismaPkg;
const prisma = new PrismaClient();

type Muscle =
  | "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS"
  | "LEGS" | "GLUTES" | "CORE" | "CARDIO" | "FULL_BODY";

// [key, name, muscle, equipment, coaching cue]
const EXERCISES: [string, string, Muscle, string, string][] = [
  // Chest
  ["barbell-bench-press", "Barbell bench press", "CHEST", "Barbell", "Feet planted, shoulder blades squeezed, bar to mid-chest."],
  ["incline-dumbbell-press", "Incline dumbbell press", "CHEST", "Dumbbell", "Bench at 30°, press up and slightly in, control the way down."],
  ["dumbbell-bench-press", "Dumbbell bench press", "CHEST", "Dumbbell", "Elbows ~45° from body, full stretch at the bottom."],
  ["push-up", "Push-up", "CHEST", "Bodyweight", "Body in a straight line, chest to just above the floor."],
  ["chest-fly-machine", "Pec deck / machine fly", "CHEST", "Machine", "Soft elbows, squeeze the chest at the middle."],
  ["cable-crossover", "Cable crossover", "CHEST", "Cable", "Slight forward lean, hug a big tree."],
  ["chest-dip", "Chest dip", "CHEST", "Bodyweight", "Lean forward, go to a comfortable depth."],
  // Back
  ["deadlift", "Deadlift", "BACK", "Barbell", "Bar over mid-foot, flat back, push the floor away."],
  ["lat-pulldown", "Lat pulldown", "BACK", "Machine", "Pull to upper chest, elbows down and back."],
  ["pull-up", "Pull-up", "BACK", "Bodyweight", "Full hang to chin over bar; use band assist if needed."],
  ["seated-cable-row", "Seated cable row", "BACK", "Cable", "Chest up, pull to the belly button, squeeze shoulder blades."],
  ["dumbbell-row", "One-arm dumbbell row", "BACK", "Dumbbell", "Flat back, pull the elbow toward the hip."],
  ["barbell-row", "Barbell bent-over row", "BACK", "Barbell", "Hinge to ~45°, pull to lower ribs."],
  ["t-bar-row", "T-bar row", "BACK", "Machine", "Chest on pad, drive elbows back."],
  ["back-extension", "Back extension", "BACK", "Bodyweight", "Hinge at the hips, don't over-arch at the top."],
  // Shoulders
  ["overhead-press", "Barbell overhead press", "SHOULDERS", "Barbell", "Glutes tight, press straight up, head through at the top."],
  ["dumbbell-shoulder-press", "Dumbbell shoulder press", "SHOULDERS", "Dumbbell", "Seated, press up without clanking the bells."],
  ["lateral-raise", "Lateral raise", "SHOULDERS", "Dumbbell", "Lead with elbows, stop at shoulder height."],
  ["rear-delt-fly", "Rear delt fly", "SHOULDERS", "Dumbbell", "Hinge forward, open the arms wide, small weight."],
  ["face-pull", "Face pull", "SHOULDERS", "Cable", "Rope to the forehead, elbows high, thumbs back."],
  ["arnold-press", "Arnold press", "SHOULDERS", "Dumbbell", "Rotate palms from facing you to facing forward."],
  // Biceps
  ["barbell-curl", "Barbell curl", "BICEPS", "Barbell", "Elbows pinned, no swinging."],
  ["dumbbell-curl", "Dumbbell curl", "BICEPS", "Dumbbell", "Supinate (turn the pinky up) at the top."],
  ["hammer-curl", "Hammer curl", "BICEPS", "Dumbbell", "Neutral grip, slow on the way down."],
  ["preacher-curl", "Preacher curl", "BICEPS", "Machine", "Full stretch at the bottom, don't lock out hard."],
  // Triceps
  ["triceps-pushdown", "Triceps rope pushdown", "TRICEPS", "Cable", "Elbows by your sides, spread the rope at the bottom."],
  ["overhead-triceps-extension", "Overhead triceps extension", "TRICEPS", "Dumbbell", "Elbows point forward, deep stretch behind the head."],
  ["skull-crusher", "Skull crusher", "TRICEPS", "Barbell", "Lower to the forehead, elbows stay still."],
  ["bench-dip", "Bench dip", "TRICEPS", "Bodyweight", "Hands behind on a bench, elbows straight back."],
  ["close-grip-bench", "Close-grip bench press", "TRICEPS", "Barbell", "Hands shoulder-width, elbows tucked."],
  // Legs
  ["barbell-squat", "Barbell back squat", "LEGS", "Barbell", "Brace, sit between the hips, knees track over toes."],
  ["goblet-squat", "Goblet squat", "LEGS", "Dumbbell", "Hold the bell at chest, elbows inside knees at the bottom."],
  ["leg-press", "Leg press", "LEGS", "Machine", "Lower until the knees reach ~90°, don't lock out."],
  ["walking-lunge", "Walking lunge", "LEGS", "Dumbbell", "Long step, back knee kisses the floor."],
  ["bulgarian-split-squat", "Bulgarian split squat", "LEGS", "Dumbbell", "Rear foot on bench, drop straight down."],
  ["leg-extension", "Leg extension", "LEGS", "Machine", "Pause and squeeze at the top."],
  ["leg-curl", "Lying leg curl", "LEGS", "Machine", "Hips down, curl heels toward glutes."],
  ["romanian-deadlift", "Romanian deadlift", "LEGS", "Barbell", "Soft knees, push hips back until hamstrings stretch."],
  ["calf-raise", "Standing calf raise", "LEGS", "Machine", "Full stretch at the bottom, pause at the top."],
  // Glutes
  ["hip-thrust", "Barbell hip thrust", "GLUTES", "Barbell", "Chin tucked, drive through heels, squeeze at the top."],
  ["glute-bridge", "Glute bridge", "GLUTES", "Bodyweight", "Ribs down, lift hips until the body is straight."],
  ["cable-kickback", "Cable glute kickback", "GLUTES", "Cable", "Kick back and slightly out, don't arch the lower back."],
  ["sumo-deadlift", "Sumo deadlift", "GLUTES", "Barbell", "Wide stance, toes out, chest up."],
  // Core
  ["plank", "Plank", "CORE", "Bodyweight", "Squeeze glutes, ribs down, breathe."],
  ["side-plank", "Side plank", "CORE", "Bodyweight", "Hips high, straight line head to heels."],
  ["crunch", "Crunch", "CORE", "Bodyweight", "Curl ribs toward hips, don't pull the neck."],
  ["hanging-knee-raise", "Hanging knee raise", "CORE", "Bodyweight", "No swinging, curl the pelvis up."],
  ["russian-twist", "Russian twist", "CORE", "Bodyweight", "Lean back slightly, rotate from the ribs."],
  ["mountain-climber", "Mountain climber", "CORE", "Bodyweight", "Hips level, drive knees fast."],
  ["cable-crunch", "Cable crunch", "CORE", "Cable", "Kneel, crunch elbows toward knees."],
  // Cardio / full body
  ["treadmill", "Treadmill walk / run", "CARDIO", "Machine", "Incline walk is great for fat loss."],
  ["cycling", "Stationary bike", "CARDIO", "Machine", "Steady pace or intervals."],
  ["rowing-machine", "Rowing machine", "CARDIO", "Machine", "Legs, then body, then arms."],
  ["skipping", "Skipping rope", "CARDIO", "Rope", "Light on the toes, small jumps."],
  ["burpee", "Burpee", "FULL_BODY", "Bodyweight", "Chest to floor, jump up with a clap."],
  ["kettlebell-swing", "Kettlebell swing", "FULL_BODY", "Kettlebell", "Hinge, snap the hips, bell floats to chest height."],
];

type Item = [key: string, sets: number, reps: string, restSec?: number];
type Day = { weekday: number; title: string; items: Item[] };

const TEMPLATES: { key: string; name: string; notes: string; days: Day[] }[] = [
  {
    key: "beginner-full-body-3",
    name: "Beginner full body · 3 days",
    notes: "Perfect first plan. Learn the movements, add a little weight each week.",
    days: [
      { weekday: 1, title: "Full body A", items: [["goblet-squat", 3, "10"], ["dumbbell-bench-press", 3, "10"], ["lat-pulldown", 3, "10"], ["glute-bridge", 3, "12", 60], ["plank", 3, "30s", 45]] },
      { weekday: 3, title: "Full body B", items: [["leg-press", 3, "12"], ["dumbbell-shoulder-press", 3, "10"], ["seated-cable-row", 3, "10"], ["walking-lunge", 2, "10 each"], ["crunch", 3, "15", 45]] },
      { weekday: 5, title: "Full body C", items: [["romanian-deadlift", 3, "10"], ["push-up", 3, "8-12"], ["dumbbell-row", 3, "10 each"], ["lateral-raise", 2, "15", 60], ["mountain-climber", 3, "30s", 45]] },
    ],
  },
  {
    key: "push-pull-legs-6",
    name: "Push · Pull · Legs · 6 days",
    notes: "Classic muscle-building split for intermediate lifters.",
    days: [
      { weekday: 1, title: "Push", items: [["barbell-bench-press", 4, "6-8", 120], ["incline-dumbbell-press", 3, "8-10"], ["overhead-press", 3, "8"], ["lateral-raise", 3, "12-15", 60], ["triceps-pushdown", 3, "12", 60]] },
      { weekday: 2, title: "Pull", items: [["deadlift", 3, "5", 150], ["pull-up", 3, "6-10"], ["barbell-row", 3, "8"], ["face-pull", 3, "15", 60], ["barbell-curl", 3, "10", 60]] },
      { weekday: 3, title: "Legs", items: [["barbell-squat", 4, "6-8", 150], ["romanian-deadlift", 3, "8-10"], ["leg-press", 3, "12"], ["leg-curl", 3, "12", 60], ["calf-raise", 4, "15", 45]] },
      { weekday: 4, title: "Push", items: [["dumbbell-bench-press", 4, "8-10"], ["arnold-press", 3, "10"], ["cable-crossover", 3, "12", 60], ["lateral-raise", 3, "15", 60], ["overhead-triceps-extension", 3, "12", 60]] },
      { weekday: 5, title: "Pull", items: [["lat-pulldown", 4, "8-10"], ["seated-cable-row", 3, "10"], ["dumbbell-row", 3, "10 each"], ["rear-delt-fly", 3, "15", 60], ["hammer-curl", 3, "12", 60]] },
      { weekday: 6, title: "Legs", items: [["leg-press", 4, "10"], ["bulgarian-split-squat", 3, "10 each"], ["leg-extension", 3, "12", 60], ["hip-thrust", 3, "10"], ["hanging-knee-raise", 3, "12", 60]] },
    ],
  },
  {
    key: "upper-lower-4",
    name: "Upper · Lower · 4 days",
    notes: "Balanced strength and size with recovery days built in.",
    days: [
      { weekday: 1, title: "Upper", items: [["barbell-bench-press", 4, "6-8", 120], ["barbell-row", 4, "8"], ["dumbbell-shoulder-press", 3, "10"], ["lat-pulldown", 3, "10"], ["dumbbell-curl", 2, "12", 60], ["triceps-pushdown", 2, "12", 60]] },
      { weekday: 2, title: "Lower", items: [["barbell-squat", 4, "6-8", 150], ["romanian-deadlift", 3, "8"], ["walking-lunge", 3, "10 each"], ["leg-curl", 3, "12", 60], ["plank", 3, "45s", 45]] },
      { weekday: 4, title: "Upper", items: [["incline-dumbbell-press", 4, "8-10"], ["pull-up", 4, "6-10"], ["arnold-press", 3, "10"], ["seated-cable-row", 3, "10"], ["hammer-curl", 2, "12", 60], ["skull-crusher", 2, "10", 60]] },
      { weekday: 5, title: "Lower", items: [["deadlift", 3, "5", 150], ["leg-press", 3, "12"], ["hip-thrust", 3, "10"], ["leg-extension", 3, "12", 60], ["calf-raise", 4, "15", 45]] },
    ],
  },
  {
    key: "fat-loss-circuit-4",
    name: "Fat-loss circuits · 4 days",
    notes: "Short rests, high energy. Pair with a calorie deficit and daily steps.",
    days: [
      { weekday: 1, title: "Circuit A", items: [["goblet-squat", 3, "15", 30], ["push-up", 3, "12", 30], ["kettlebell-swing", 3, "15", 30], ["mountain-climber", 3, "40s", 30], ["treadmill", 1, "15 min", 0]] },
      { weekday: 2, title: "Circuit B", items: [["walking-lunge", 3, "12 each", 30], ["dumbbell-row", 3, "12 each", 30], ["burpee", 3, "10", 30], ["russian-twist", 3, "20", 30], ["cycling", 1, "15 min", 0]] },
      { weekday: 4, title: "Circuit C", items: [["leg-press", 3, "15", 30], ["dumbbell-shoulder-press", 3, "12", 30], ["skipping", 3, "60s", 30], ["plank", 3, "40s", 30], ["rowing-machine", 1, "10 min", 0]] },
      { weekday: 5, title: "Circuit D", items: [["romanian-deadlift", 3, "12", 30], ["lat-pulldown", 3, "12", 30], ["glute-bridge", 3, "15", 30], ["burpee", 3, "10", 30], ["treadmill", 1, "20 min incline", 0]] },
    ],
  },
];

async function main() {
  for (const [key, name, muscle, equipment, instructions] of EXERCISES) {
    await prisma.exercise.upsert({
      where: { key },
      create: { key, name, muscle, equipment, instructions },
      update: { name, muscle, equipment, instructions },
    });
  }
  const byKey = new Map(
    (await prisma.exercise.findMany({ where: { key: { not: null } }, select: { id: true, key: true } })).map((e) => [e.key!, e.id]),
  );

  for (const t of TEMPLATES) {
    // Rebuild each built-in template from scratch so edits here take effect.
    await prisma.workoutPlan.deleteMany({ where: { key: t.key } });
    await prisma.workoutPlan.create({
      data: {
        key: t.key,
        name: t.name,
        notes: t.notes,
        isTemplate: true,
        days: {
          create: t.days.map((d) => ({
            weekday: d.weekday,
            title: d.title,
            exercises: {
              create: d.items.map(([exKey, sets, reps, restSec], order) => {
                const exerciseId = byKey.get(exKey);
                if (!exerciseId) throw new Error(`Template ${t.key}: unknown exercise ${exKey}`);
                return { exerciseId, order, sets, reps, restSec: restSec ?? 90 };
              }),
            },
          })),
        },
      },
    });
  }
  console.log(`Seeded ${EXERCISES.length} exercises and ${TEMPLATES.length} templates.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
