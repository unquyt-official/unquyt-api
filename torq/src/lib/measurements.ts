/** Shared by the measurement form (browser) and the progress views (server). */
export const MEASURE_FIELDS = [
  ["waistCm", "Waist (cm)"],
  ["chestCm", "Chest (cm)"],
  ["hipsCm", "Hips (cm)"],
  ["armCm", "Arm (cm)"],
  ["thighCm", "Thigh (cm)"],
  ["bodyFatPct", "Body fat (%)"],
] as const;

export type MeasureKey = (typeof MEASURE_FIELDS)[number][0];
