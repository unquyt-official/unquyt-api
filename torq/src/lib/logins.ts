import "server-only";

import { api } from "@/lib/api";

/** Delete a person's login (used when their profile is deleted). Demo logins are protected by the API. */
export async function deleteLogin(userId: string | null): Promise<void> {
  if (!userId) return;
  const res = await api(`/v1/internal/logins/${userId}`, {
    method: "DELETE",
    as: "internal",
  });
  if (!res.ok && res.status !== 404 && res.status !== 403)
    console.error("deleteLogin failed", userId, res.error);
}

/** If someone with a login changes email, keep their login email in sync. */
export async function syncLoginEmail(
  userId: string | null,
  email: string | null,
): Promise<string | null> {
  if (!userId || !email) return null;
  const res = await api(`/v1/internal/logins/${userId}`, {
    method: "PATCH",
    as: "internal",
    body: { email },
  });
  if (res.ok) return null;
  if (res.status === 403)
    return "Email saved, but login emails can't change in the demo.";
  return `Email saved, but their login email couldn't be updated: ${res.error}`;
}
