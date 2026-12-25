/**
 * Torq session cookie: a JWT issued by the Torq API (Django, /api) and signed
 * with AUTH_JWT_SECRET (HS256). Verified locally here, with no network call,
 * by both the proxy and the data access layer. Works in any JS runtime.
 */
export const SESSION_COOKIE = "torq_session";
export const SESSION_MAX_AGE = 30 * 24 * 3600; // matches the API's SESSION_DAYS

export type SessionClaims = { sub: string; tv: number; exp: number };

const b64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );

let keyPromise: Promise<CryptoKey> | null = null;
function key(secret: string) {
  return (keyPromise ??= crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  ));
}

/** The verified claims, or null if the token is missing, forged or expired. */
export async function verifySession(
  token: string | undefined | null,
): Promise<SessionClaims | null> {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    if (header.alg !== "HS256") return null;
    const ok = await crypto.subtle.verify(
      "HMAC",
      await key(secret),
      b64url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
    if (!ok) return null;
    const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1])));
    if (typeof claims.sub !== "string" || typeof claims.exp !== "number")
      return null;
    if (claims.exp * 1000 <= Date.now()) return null;
    return claims as SessionClaims;
  } catch {
    return null;
  }
}
