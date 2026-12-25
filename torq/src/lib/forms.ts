import { z } from "zod";

/** Shared result type for every form's server action. */
export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export function fieldErrors(error: z.ZodError): FormState {
  return { fieldErrors: z.flattenError(error).fieldErrors };
}

// HTML forms send "" for empty fields; treat those as "not provided".
const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

export const optionalText = (max = 200) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

export const optionalEmail = () =>
  z.preprocess(
    emptyToUndefined,
    z.email("Enter a valid email").trim().toLowerCase().optional(),
  );

export const optionalPhone = () =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^[+0-9\s-]{10,15}$/, "Enter a valid phone number")
      .optional(),
  );

export const optionalNumber = (min: number, max: number, label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label} must be a number` })
      .min(min, `${label} looks too low`)
      .max(max, `${label} looks too high`)
      .optional(),
  );

export const optionalEnum = <const T extends readonly [string, ...string[]]>(
  values: T,
) => z.preprocess(emptyToUndefined, z.enum(values).optional());

export const optionalUuid = () =>
  z.preprocess(emptyToUndefined, z.uuid().optional());

export const optionalDate = () =>
  z.preprocess(emptyToUndefined, z.iso.date("Enter a valid date").optional());

/** "YYYY-MM-DD" -> UTC-midnight Date */
export const parseDay = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

/** Prisma unique-constraint violation? */
export function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === "object" && e !== null && "code" in e && e.code === "P2002"
  );
}
