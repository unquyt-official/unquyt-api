"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { api, isApiConfigured } from "@/lib/api";

export type AccessState = FormState & {
  credentials?: { email: string; password: string };
};

const NOT_CONFIGURED =
  "Portal logins aren't set up yet: add API_URL and INTERNAL_API_KEY to the server's .env.";

/** Easy to read aloud or type on a phone, e.g. "torq-4821-km". */
function temporaryPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz"; // no i, l, o (look like 1/0)
  const pick = () => letters[randomInt(letters.length)];
  return `torq-${randomInt(1000, 10000)}-${pick()}${pick()}`;
}

/** Load a member/trainer of the owner's gym from the submitted form. */
async function loadPerson(formData: FormData) {
  const { owner, gymId } = await requireOwner();
  if (owner.gym?.isDemo) return null; // demo: no real logins get created or changed
  const id = z.uuid().safeParse(formData.get("profileId"));
  if (!id.success) return null;
  return prisma.profile.findFirst({
    where: { id: id.data, gymId, role: { in: ["MEMBER", "TRAINER"] } },
  });
}

function revalidatePerson(p: { id: string; role: string }) {
  const base = p.role === "TRAINER" ? "/owner/trainers" : "/owner/members";
  revalidatePath(base);
  revalidatePath(`${base}/${p.id}`);
}

export async function grantAccess(
  _prev: AccessState,
  formData: FormData,
): Promise<AccessState> {
  if (!isApiConfigured()) return { error: NOT_CONFIGURED };
  const person = await loadPerson(formData);
  if (!person) return { error: "Person not found." };
  if (person.userId) return { error: "They already have portal access." };
  if (!person.email)
    return { error: "Add an email address first. It's their login ID." };

  const password = temporaryPassword();
  // The owner vouches for the address; no confirmation email needed.
  const res = await api<{ userId: string }>("/v1/internal/logins", {
    as: "internal",
    body: { email: person.email, password },
  });
  if (!res.ok) return { error: res.error };

  await prisma.profile.update({
    where: { id: person.id },
    data: { userId: res.userId },
  });
  revalidatePerson(person);
  return {
    success:
      "Login created. Share these details now; the password won't be shown again.",
    credentials: { email: person.email, password },
  };
}

export async function resetAccessPassword(
  _prev: AccessState,
  formData: FormData,
): Promise<AccessState> {
  if (!isApiConfigured()) return { error: NOT_CONFIGURED };
  const person = await loadPerson(formData);
  if (!person?.userId || !person.email)
    return { error: "They don't have portal access." };

  const password = temporaryPassword();
  const res = await api(`/v1/internal/logins/${person.userId}`, {
    method: "PATCH",
    as: "internal",
    body: { password }, // also signs them out on other devices
  });
  if (!res.ok) return { error: `Couldn't reset the password: ${res.error}` };
  return {
    success: "New password set. Share it now; it won't be shown again.",
    credentials: { email: person.email, password },
  };
}

export async function revokeAccess(
  _prev: AccessState,
  formData: FormData,
): Promise<AccessState> {
  if (!isApiConfigured()) return { error: NOT_CONFIGURED };
  const person = await loadPerson(formData);
  if (!person?.userId) return { error: "They don't have portal access." };

  const res = await api(`/v1/internal/logins/${person.userId}`, {
    method: "DELETE",
    as: "internal",
  });
  if (!res.ok && res.status !== 404)
    return { error: `Couldn't remove access: ${res.error}` };
  await prisma.profile.update({
    where: { id: person.id },
    data: { userId: null },
  });
  revalidatePerson(person);
  return { success: "Portal access removed." };
}
