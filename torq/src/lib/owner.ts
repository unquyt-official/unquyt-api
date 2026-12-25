import "server-only";

import { requireProfile } from "@/lib/auth";

/**
 * Every owner page and action starts here. Returns the owner and their gymId;
 * ALL queries must be filtered by this gymId so gyms never see each other's data.
 */
export async function requireOwner() {
  const owner = await requireProfile(["OWNER", "PLATFORM_ADMIN"]);
  if (!owner.gymId) throw new Error("Owner has no gym");
  return { owner, gymId: owner.gymId };
}
