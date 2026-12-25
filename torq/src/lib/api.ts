import "server-only";

import { cookies, headers } from "next/headers";

import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session";

/**
 * Calls the Torq API (Django backend in /api). Server-side only.
 *  - as: "user"     → forwards the signed-in person's session (default)
 *  - as: "internal" → the Next.js server itself (X-Internal-Key)
 *  - as: "public"   → no credentials
 * Never throws for HTTP errors: returns { ok:false, error } with a friendly message.
 */
export type ApiResult<T> =
  | ({ ok: true; status: number } & T)
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
      fields?: Record<string, string[]>;
    };

export const isApiConfigured = () =>
  Boolean(process.env.API_URL && process.env.INTERNAL_API_KEY);

export async function api<T = Record<string, unknown>>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    as?: "user" | "internal" | "public";
    idempotencyKey?: string;
    timeoutMs?: number;
  } = {},
): Promise<ApiResult<T>> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  if (!base)
    return {
      ok: false,
      status: 503,
      error: "Torq's server isn't set up yet: add API_URL to .env.",
    };
  const h: Record<string, string> = { "Content-Type": "application/json" };
  const as = opts.as ?? "user";
  if (as === "user") {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (token) h.Authorization = `Bearer ${token}`;
  }
  if (as === "internal")
    h["X-Internal-Key"] = process.env.INTERNAL_API_KEY ?? "";
  if (opts.idempotencyKey) h["Idempotency-Key"] = opts.idempotencyKey;
  try {
    const ip = (await headers()).get("x-forwarded-for");
    if (ip) h["X-Torq-Client-Ip"] = ip.split(",")[0].trim();
  } catch {
    // outside a request (scripts): no client IP
  }
  try {
    const res = await fetch(base + path, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: h,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    if (!res.ok)
      return {
        ok: false,
        status: res.status,
        error:
          typeof data.error === "string"
            ? data.error
            : "Something went wrong. Please try again.",
        code: typeof data.code === "string" ? data.code : undefined,
        fields: data.fields as Record<string, string[]> | undefined,
      };
    return { ok: true, status: res.status, ...(data as T) };
  } catch (e) {
    console.error("Torq API", path, e);
    return {
      ok: false,
      status: 503,
      error:
        "Couldn't reach Torq's server. Check your connection and try again.",
      code: "unreachable",
    };
  }
}

/** Store the session the API issued (login, signup, password change). */
export async function setSession(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
