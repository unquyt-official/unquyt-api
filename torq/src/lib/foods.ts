import type { MealType } from "@prisma/client";

/**
 * Common Indian foods with APPROXIMATE values per typical serving, for quick
 * logging. A full food database arrives with the meal planner (Phase 4).
 */
export type FoodPreset = {
  name: string;
  serving: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  emoji: string;
  /** Diet tags for filtering. veg = lacto-vegetarian; jain = no onion/garlic/roots. */
  diet: ("veg" | "egg" | "nonveg" | "vegan" | "jain")[];
};

// [name, serving, kcal, protein, carbs, fat, emoji, diet tags]
type Row = [
  string,
  string,
  number,
  number,
  number,
  number,
  string,
  FoodPreset["diet"],
];
const V: FoodPreset["diet"] = ["veg"];
const VJ: FoodPreset["diet"] = ["veg", "jain"];
const VV: FoodPreset["diet"] = ["veg", "vegan"];
const VVJ: FoodPreset["diet"] = ["veg", "vegan", "jain"];
const E: FoodPreset["diet"] = ["egg"];
const N: FoodPreset["diet"] = ["nonveg"];

// ponytail: static list in code (approximate home-style portions); move to a DB table if gyms need to edit it.
const ROWS: Row[] = [
  // Breads & grains
  ["Roti / chapati", "1 roti", 120, 3, 18, 3.5, "🫓", VVJ],
  ["Phulka (no ghee)", "1 phulka", 85, 3, 17, 0.5, "🫓", VVJ],
  ["Paratha", "1 plain", 220, 5, 30, 9, "🫓", VJ],
  ["Aloo paratha", "1 paratha", 300, 6, 40, 13, "🫓", V],
  ["Paneer paratha", "1 paratha", 320, 12, 34, 15, "🫓", V],
  ["Bajra / jowar roti", "1 roti", 110, 3.5, 21, 1.5, "🫓", VVJ],
  ["Rice (cooked)", "1 cup", 200, 4, 44, 0.5, "🍚", VVJ],
  ["Brown rice (cooked)", "1 cup", 215, 5, 45, 1.8, "🍚", VVJ],
  ["Jeera rice", "1 cup", 240, 4.5, 44, 5, "🍚", VJ],
  ["Veg pulao", "1 cup", 260, 6, 42, 7, "🍚", V],
  ["Khichdi", "1 bowl", 280, 10, 45, 6, "🥣", V],
  ["Curd rice", "1 bowl", 250, 7, 40, 6, "🍚", V],
  ["Biryani (veg)", "1 plate", 380, 9, 55, 13, "🍛", V],
  ["Biryani (chicken)", "1 plate", 450, 22, 50, 17, "🍛", N],
  ["Poha", "1 plate", 250, 5, 42, 7, "🍽️", V],
  ["Upma", "1 plate", 250, 6, 38, 8, "🍽️", V],
  ["Oats (cooked in water)", "40 g dry", 150, 5, 27, 2.5, "🥣", VVJ],
  ["Oats with milk", "1 bowl", 260, 11, 38, 7, "🥣", VJ],
  ["Daliya / broken wheat", "1 bowl", 180, 6, 34, 2, "🥣", VVJ],
  ["Brown bread", "2 slices", 140, 6, 24, 2, "🍞", VV],
  ["Muesli (no sugar)", "40 g", 150, 4, 26, 3.5, "🥣", VJ],
  // South Indian
  ["Idli", "2 idlis", 120, 4, 24, 0.5, "⚪", VV],
  ["Dosa", "1 plain", 170, 4, 28, 5, "🥞", VV],
  ["Masala dosa", "1 dosa", 300, 6, 42, 12, "🥞", VV],
  ["Uttapam", "1 uttapam", 220, 6, 34, 6, "🥞", VV],
  ["Sambar", "1 katori", 130, 6, 18, 4, "🥣", VV],
  ["Coconut chutney", "2 tbsp", 70, 1, 3, 6, "🥥", VVJ],
  // Dals & legumes
  ["Dal (toor / moong)", "1 katori", 150, 9, 20, 4, "🥣", VJ],
  ["Dal tadka", "1 katori", 180, 9, 20, 7, "🥣", V],
  ["Dal makhani", "1 katori", 260, 10, 24, 14, "🥣", V],
  ["Rajma", "1 katori", 200, 10, 28, 5, "🥣", VV],
  ["Chole", "1 katori", 210, 9, 30, 6, "🥣", VV],
  ["Sprouts salad", "1 bowl", 120, 8, 18, 1.5, "🌱", VVJ],
  ["Besan chilla", "2 chillas", 220, 12, 26, 7, "🥞", VJ],
  ["Moong dal chilla", "2 chillas", 200, 13, 26, 4, "🥞", VJ],
  // Vegetables
  ["Mixed sabzi", "1 katori", 120, 3, 12, 7, "🥗", V],
  ["Aloo sabzi", "1 katori", 170, 3, 24, 7, "🥔", V],
  ["Bhindi sabzi", "1 katori", 110, 3, 10, 7, "🥗", VVJ],
  ["Palak sabzi", "1 katori", 90, 4, 8, 5, "🥬", VV],
  ["Green salad", "1 bowl", 40, 2, 8, 0.3, "🥗", VVJ],
  ["Vegetable soup", "1 bowl", 80, 3, 12, 2, "🍲", VV],
  // Paneer, dairy, soy
  ["Paneer", "100 g", 265, 18, 4, 20, "🧀", VJ],
  ["Paneer bhurji", "1 katori", 280, 16, 8, 20, "🧀", V],
  ["Palak paneer", "1 katori", 260, 12, 10, 19, "🧀", V],
  ["Paneer tikka", "6 pieces", 300, 20, 8, 21, "🧀", V],
  ["Tofu", "100 g", 145, 15, 3, 8, "🧈", VVJ],
  ["Soya chunks (cooked)", "1 katori", 170, 24, 14, 1, "🌰", VVJ],
  ["Curd / dahi", "1 katori", 100, 6, 7, 5, "🥛", VJ],
  ["Greek yogurt", "150 g", 130, 15, 6, 5, "🥛", VJ],
  ["Buttermilk / chaas", "1 glass", 40, 3, 5, 1, "🥛", VJ],
  ["Milk (toned)", "1 glass", 150, 8, 12, 7, "🥛", VJ],
  ["Raita", "1 katori", 90, 4, 7, 5, "🥛", V],
  ["Lassi (sweet)", "1 glass", 220, 7, 32, 7, "🥛", VJ],
  // Eggs
  ["Boiled egg", "1 egg", 78, 6, 0.6, 5, "🥚", E],
  ["Egg whites", "3 whites", 52, 11, 0.7, 0.2, "🥚", E],
  ["Omelette", "2 eggs", 190, 13, 2, 14, "🍳", E],
  ["Egg bhurji", "2 eggs", 210, 13, 4, 16, "🍳", E],
  ["Egg curry", "1 katori", 240, 13, 8, 17, "🍛", E],
  // Non-veg
  ["Chicken breast (grilled)", "100 g", 165, 31, 0, 3.6, "🍗", N],
  ["Chicken curry", "1 katori", 250, 20, 6, 16, "🍛", N],
  ["Tandoori chicken", "2 pieces", 260, 30, 4, 13, "🍗", N],
  ["Chicken tikka", "6 pieces", 230, 32, 4, 9, "🍢", N],
  ["Fish curry", "1 katori", 220, 22, 6, 12, "🐟", N],
  ["Grilled fish", "100 g", 150, 26, 0, 5, "🐟", N],
  ["Mutton curry", "1 katori", 320, 22, 6, 23, "🍛", N],
  ["Prawns curry", "1 katori", 200, 20, 6, 10, "🦐", N],
  // Fruits & nuts
  ["Banana", "1 medium", 105, 1.3, 27, 0.4, "🍌", VVJ],
  ["Apple", "1 medium", 95, 0.5, 25, 0.3, "🍎", VVJ],
  ["Papaya", "1 bowl", 60, 0.7, 15, 0.2, "🍈", VVJ],
  ["Orange", "1 medium", 62, 1.2, 15, 0.2, "🍊", VVJ],
  ["Guava", "1 medium", 68, 2.6, 14, 1, "🍐", VVJ],
  ["Mango", "1 medium", 150, 2, 37, 0.6, "🥭", VVJ],
  ["Watermelon", "1 bowl", 45, 0.9, 11, 0.2, "🍉", VVJ],
  ["Almonds", "10 pieces", 70, 2.5, 2.5, 6, "🌰", VVJ],
  ["Walnuts", "4 halves", 105, 2.4, 2, 10, "🌰", VVJ],
  ["Peanuts (roasted)", "30 g", 170, 7.5, 5, 14, "🥜", VVJ],
  ["Peanut butter", "1 tbsp", 95, 4, 3, 8, "🥜", VVJ],
  ["Dates", "2 dates", 130, 1, 35, 0.2, "🌴", VVJ],
  ["Makhana (roasted)", "1 cup", 100, 3.5, 20, 0.5, "🍿", VVJ],
  ["Roasted chana", "30 g", 110, 6, 18, 2, "🌰", VVJ],
  // Supplements & drinks
  ["Whey protein", "1 scoop", 120, 24, 3, 1.5, "💪", VJ],
  ["Plant protein", "1 scoop", 120, 22, 4, 2, "💪", VVJ],
  ["Chai with sugar", "1 cup", 70, 2, 10, 2.5, "☕", VJ],
  ["Black coffee", "1 cup", 5, 0.3, 0, 0, "☕", VVJ],
  ["Coconut water", "1 glass", 45, 1.7, 9, 0.5, "🥥", VVJ],
  ["Fresh lime soda (sweet)", "1 glass", 90, 0, 23, 0, "🍋", VVJ],
  // Snacks / treats
  ["Samosa", "1 piece", 260, 4, 30, 14, "🥟", V],
  ["Pakora", "5 pieces", 220, 5, 20, 13, "🥟", V],
  ["Dhokla", "4 pieces", 160, 6, 26, 4, "🟨", VJ],
  ["Bhel puri", "1 plate", 200, 5, 34, 5, "🍽️", V],
  ["Gulab jamun", "1 piece", 150, 2, 22, 6, "🍮", V],
  ["Biscuits (Marie)", "4 biscuits", 110, 2, 19, 3, "🍪", V],
];

export const FOOD_PRESETS: FoodPreset[] = ROWS.map(
  ([name, serving, calories, proteinG, carbsG, fatG, emoji, diet]) => ({
    name,
    serving,
    calories,
    proteinG,
    carbsG,
    fatG,
    emoji,
    diet,
  }),
);

/** Which presets suit a diet preference (members' profile). */
export function suitsDiet(f: FoodPreset, diet: string | null): boolean {
  switch (diet) {
    case "VEG":
      return f.diet.includes("veg");
    case "VEGAN":
      return f.diet.includes("vegan");
    case "JAIN":
      return f.diet.includes("jain");
    case "EGGETARIAN":
      return f.diet.includes("veg") || f.diet.includes("egg");
    default:
      return true; // NON_VEG or not set: everything
  }
}

export const MEALS: { value: MealType; label: string; emoji: string }[] = [
  { value: "BREAKFAST", label: "Breakfast", emoji: "🌅" },
  { value: "LUNCH", label: "Lunch", emoji: "☀️" },
  { value: "SNACK", label: "Snacks", emoji: "🍎" },
  { value: "DINNER", label: "Dinner", emoji: "🌙" },
];

/** A sensible default meal for the current time of day in India. */
export function mealForNow(): MealType {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  if (hour < 11) return "BREAKFAST";
  if (hour < 16) return "LUNCH";
  if (hour < 19) return "SNACK";
  return "DINNER";
}
