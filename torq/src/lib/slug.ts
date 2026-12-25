import { prisma } from "@/lib/prisma";

/** "Iron Paradise Gym, Pune" -> "iron-paradise-gym-pune" */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** A gym slug not yet taken; adds a short suffix on collision. */
export async function uniqueGymSlug(name: string): Promise<string> {
  const base = slugify(name) || "gym";
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const taken = await prisma.gym.findUnique({ where: { slug } });
    if (!taken) return slug;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}
