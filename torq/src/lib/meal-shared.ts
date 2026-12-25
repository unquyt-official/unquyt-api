import type { MealType } from "@prisma/client";
import { z } from "zod";

import { FOOD_PRESETS } from "@/lib/foods";

/** Shared by the meal plan editor (browser) and the save action (server). */

export const mealItemSchema = z.object({
  meal: z.enum(["BREAKFAST", "LUNCH", "SNACK", "DINNER"]),
  name: z.string().trim().min(2, "Name the food").max(80),
  quantity: z.string().trim().max(40).nullable(),
  calories: z.number().int().min(0).max(5000),
  proteinG: z.number().min(0).max(500),
  carbsG: z.number().min(0).max(500),
  fatG: z.number().min(0).max(500),
});

export const mealPlanInputSchema = z.object({
  name: z.string().trim().min(2, "Give the plan a name").max(80),
  notes: z.string().trim().max(500).nullable(),
  items: z
    .array(mealItemSchema)
    .min(1, "Add at least one food")
    .max(40, "Max 40 foods"),
});

export type MealItemInput = z.infer<typeof mealItemSchema>;
export type MealPlanInput = z.infer<typeof mealPlanInputSchema>;

export const r1 = (n: number) => Math.round(n * 10) / 10;

/** A preset food × portions as a plan item. */
export function presetItem(
  meal: MealType,
  foodName: string,
  servings = 1,
): MealItemInput {
  const f = FOOD_PRESETS.find((x) => x.name === foodName);
  if (!f) throw new Error(`Unknown food: ${foodName}`);
  return {
    meal,
    name: f.name,
    quantity: servings === 1 ? f.serving : `${servings} × ${f.serving}`,
    calories: Math.round(f.calories * servings),
    proteinG: r1(f.proteinG * servings),
    carbsG: r1(f.carbsG * servings),
    fatG: r1(f.fatG * servings),
  };
}

export function totals(
  items: Pick<MealItemInput, "calories" | "proteinG" | "carbsG" | "fatG">[],
) {
  return items.reduce(
    (t, i) => ({
      calories: t.calories + i.calories,
      proteinG: r1(t.proteinG + i.proteinG),
      carbsG: r1(t.carbsG + i.carbsG),
      fatG: r1(t.fatG + i.fatG),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

type T = [MealType, string, number?];
const B = "BREAKFAST",
  L = "LUNCH",
  S = "SNACK",
  D = "DINNER";

/** Built-in day plans. Totals are computed from the food list, never typed in. */
export const MEAL_TEMPLATES: {
  key: string;
  name: string;
  diet: string;
  items: T[];
}[] = [
  {
    key: "veg-fat-loss",
    name: "Veg · fat loss",
    diet: "VEG",
    items: [
      [B, "Moong dal chilla"],
      [B, "Curd / dahi"],
      [L, "Phulka (no ghee)", 2],
      [L, "Dal (toor / moong)"],
      [L, "Mixed sabzi"],
      [L, "Green salad"],
      [S, "Sprouts salad"],
      [S, "Buttermilk / chaas"],
      [D, "Paneer bhurji"],
      [D, "Phulka (no ghee)", 1],
      [D, "Vegetable soup"],
    ],
  },
  {
    key: "veg-muscle-gain",
    name: "Veg · muscle gain",
    diet: "VEG",
    items: [
      [B, "Oats with milk"],
      [B, "Banana"],
      [B, "Almonds", 2],
      [L, "Roti / chapati", 3],
      [L, "Rajma"],
      [L, "Rice (cooked)"],
      [L, "Curd / dahi"],
      [S, "Whey protein"],
      [S, "Peanut butter"],
      [S, "Banana"],
      [D, "Palak paneer"],
      [D, "Roti / chapati", 2],
      [D, "Soya chunks (cooked)"],
    ],
  },
  {
    key: "nonveg-fat-loss",
    name: "Non-veg · fat loss",
    diet: "NON_VEG",
    items: [
      [B, "Omelette"],
      [B, "Brown bread"],
      [L, "Chicken breast (grilled)", 1.5],
      [L, "Brown rice (cooked)", 0.75],
      [L, "Green salad"],
      [S, "Greek yogurt"],
      [S, "Apple"],
      [D, "Grilled fish"],
      [D, "Palak sabzi"],
      [D, "Phulka (no ghee)", 1],
    ],
  },
  {
    key: "nonveg-muscle-gain",
    name: "Non-veg · muscle gain",
    diet: "NON_VEG",
    items: [
      [B, "Egg bhurji"],
      [B, "Paratha"],
      [B, "Milk (toned)"],
      [L, "Chicken curry"],
      [L, "Rice (cooked)", 1.5],
      [L, "Dal (toor / moong)"],
      [S, "Whey protein"],
      [S, "Banana"],
      [S, "Peanuts (roasted)"],
      [D, "Tandoori chicken"],
      [D, "Roti / chapati", 3],
      [D, "Raita"],
    ],
  },
  {
    key: "egg-balanced",
    name: "Eggetarian · balanced",
    diet: "EGGETARIAN",
    items: [
      [B, "Boiled egg", 2],
      [B, "Poha"],
      [L, "Roti / chapati", 3],
      [L, "Chole"],
      [L, "Curd / dahi"],
      [S, "Egg whites"],
      [S, "Papaya"],
      [S, "Almonds", 2],
      [D, "Egg curry"],
      [D, "Jeera rice", 0.75],
      [D, "Green salad"],
    ],
  },
  {
    key: "jain-balanced",
    name: "Jain · balanced",
    diet: "JAIN",
    items: [
      [B, "Besan chilla"],
      [B, "Milk (toned)"],
      [L, "Roti / chapati", 2],
      [L, "Dal (toor / moong)"],
      [L, "Bhindi sabzi"],
      [L, "Curd / dahi"],
      [S, "Makhana (roasted)"],
      [S, "Banana"],
      [S, "Almonds", 2],
      [D, "Paneer", 0.75],
      [D, "Phulka (no ghee)", 2],
      [D, "Buttermilk / chaas"],
    ],
  },
];

export function templateItems(key: string): MealItemInput[] {
  const t = MEAL_TEMPLATES.find((x) => x.key === key);
  return t
    ? t.items.map(([meal, name, n]) => presetItem(meal, name, n ?? 1))
    : [];
}

/** Combo meals: several foods added in one tap. Built from the food list. */
export const MEAL_COMBOS: {
  name: string;
  emoji: string;
  diet: string[];
  items: [string, number?][];
}[] = [
  {
    name: "Dal chawal",
    emoji: "🍛",
    diet: ["VEG", "VEGAN", "JAIN", "EGGETARIAN", "NON_VEG"],
    items: [["Dal (toor / moong)"], ["Rice (cooked)"], ["Green salad"]],
  },
  {
    name: "Roti sabzi dal",
    emoji: "🫓",
    diet: ["VEG", "EGGETARIAN", "NON_VEG"],
    items: [["Roti / chapati", 2], ["Mixed sabzi"], ["Dal (toor / moong)"]],
  },
  {
    name: "Rajma chawal",
    emoji: "🍛",
    diet: ["VEG", "VEGAN", "EGGETARIAN", "NON_VEG"],
    items: [["Rajma"], ["Rice (cooked)"], ["Curd / dahi"]],
  },
  {
    name: "Idli sambar",
    emoji: "⚪",
    diet: ["VEG", "VEGAN", "EGGETARIAN", "NON_VEG"],
    items: [["Idli", 1.5], ["Sambar"], ["Coconut chutney"]],
  },
  {
    name: "Paneer thali",
    emoji: "🧀",
    diet: ["VEG", "EGGETARIAN", "NON_VEG"],
    items: [
      ["Palak paneer"],
      ["Roti / chapati", 2],
      ["Jeera rice", 0.5],
      ["Raita"],
    ],
  },
  {
    name: "Jain thali",
    emoji: "🍽️",
    diet: ["JAIN", "VEG"],
    items: [
      ["Phulka (no ghee)", 2],
      ["Dal (toor / moong)"],
      ["Bhindi sabzi"],
      ["Curd / dahi"],
    ],
  },
  {
    name: "Protein shake",
    emoji: "💪",
    diet: ["VEG", "JAIN", "EGGETARIAN", "NON_VEG"],
    items: [["Whey protein"], ["Banana"], ["Peanut butter"], ["Milk (toned)"]],
  },
  {
    name: "Egg toast breakfast",
    emoji: "🍳",
    diet: ["EGGETARIAN", "NON_VEG"],
    items: [["Omelette"], ["Brown bread"], ["Milk (toned)"]],
  },
  {
    name: "Chicken rice bowl",
    emoji: "🍗",
    diet: ["NON_VEG"],
    items: [
      ["Chicken breast (grilled)", 1.5],
      ["Brown rice (cooked)"],
      ["Green salad"],
    ],
  },
  {
    name: "Fish curry rice",
    emoji: "🐟",
    diet: ["NON_VEG"],
    items: [["Fish curry"], ["Rice (cooked)"], ["Green salad"]],
  },
  {
    name: "Sprouts & chaas",
    emoji: "🌱",
    diet: ["VEG", "JAIN", "EGGETARIAN", "NON_VEG"],
    items: [["Sprouts salad"], ["Buttermilk / chaas"]],
  },
];

export function comboItems(name: string, meal: MealType): MealItemInput[] {
  const c = MEAL_COMBOS.find((x) => x.name === name);
  return c ? c.items.map(([food, n]) => presetItem(meal, food, n ?? 1)) : [];
}
