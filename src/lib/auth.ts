import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { allowedAppOrigin, DEFAULT_AUTH_ORIGINS, isAllowedOwner, type AuthUser } from "@/auth-policy";

export const APP_AUTH_COOKIE = "roadwise-auth";
export const APP_OAUTH_COOKIE = "roadwise-auth-oauth";
const SESSION_COOKIE = "__Secure-neon-auth.session_token";
const CHALLENGE_COOKIES = ["__Secure-neon-auth.session_challenge", "__Secure-neon-auth.session_challange"];
export const CHALLENGE_COOKIE = CHALLENGE_COOKIES[0];
export const VERIFIER_PARAM = "neon_auth_session_verifier";

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export const authConfigured = () => Boolean(process.env.NEON_AUTH_BASE_URL && process.env.APP_ALLOWED_GOOGLE_EMAIL);

export function neonAuthUrl() {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) throw new Error("Sign-in is not configured");
  return base.replace(/\/$/, "");
}

export function setCookiesOf(response: Response): string[] {
  return typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
}

export function cookieValue(setCookies: string[], names: string[]): string | null {
  for (const header of setCookies) {
    const pair = header.split(";", 1)[0];
    const at = pair.indexOf("=");
    if (at >= 0 && names.includes(pair.slice(0, at))) return decodeURIComponent(pair.slice(at + 1));
  }
  return null;
}

export const sessionToken = (setCookies: string[]) => cookieValue(setCookies, [SESSION_COOKIE]);
export const cookieHeaderFor = (name: string, value: string) => `${name}=${value}`;

type NeonSession = {
  session?: { id?: string } | null;
  user?: { email?: string; emailVerified?: boolean; name?: string } | null;
};

// Neon Auth session API. An opaque token is sent in the Cookie header; user
// attributes are only ever read from this remote response.
export async function getNeonSession(token: string, options: { url?: string; cookie?: string; origin?: string } = {}) {
  const target = new URL(`${neonAuthUrl()}/get-session`);
  if (options.url) target.search = new URL(options.url).search;
  const response = await fetch(target, {
    headers: {
      Cookie: options.cookie ?? cookieHeaderFor(SESSION_COOKIE, token),
      "Content-Type": "application/json",
      ...(options.origin ? { Origin: options.origin } : {}),
    },
    cache: "no-store",
  });
  const json = await response.json().catch(() => null) as NeonSession | null;
  return { ok: response.ok, session: json?.session ?? null, user: json?.user ?? null, setCookies: setCookiesOf(response) };
}

async function signedInWithGoogle(token: string) {
  const response = await fetch(`${neonAuthUrl()}/list-accounts`, {
    headers: { Cookie: cookieHeaderFor(SESSION_COOKIE, token), "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!response.ok) return false;
  const accounts = await response.json().catch(() => null) as Array<{ providerId?: string }> | null;
  return Boolean(accounts?.some((account) => account.providerId === "google"));
}

// Resolves the user from Neon Auth on every call. The cookie holds only an
// opaque session token, never user attributes, and there is no test bypass.
export async function remoteOwner(token: string): Promise<AuthUser | null> {
  try {
    const { ok, session, user } = await getNeonSession(token);
    if (!ok || !session || !user?.email) return null;
    if (!(await signedInWithGoogle(token))) return null;
    const verified: AuthUser = {
      email: user.email,
      email_confirmed_at: user.emailVerified ? new Date().toISOString() : undefined,
      is_anonymous: false,
      app_metadata: { provider: "google", providers: ["google"] },
    };
    return isAllowedOwner(verified, process.env.APP_ALLOWED_GOOGLE_EMAIL) ? verified : null;
  } catch {
    return null;
  }
}

export const getOwner = cache(async () => {
  if (!authConfigured()) return null;
  try {
    const store = await cookies();
    const token = store.get(APP_AUTH_COOKIE)?.value;
    return token ? await remoteOwner(token) : null;
  } catch {
    return null;
  }
});

export async function isOwner() {
  return Boolean(await getOwner());
}

export async function requireOwner() {
  const user = await getOwner();
  if (!user) redirect("/login");
  return user;
}

export async function appOrigin() {
  const host = (await headers()).get("host");
  const origin = allowedAppOrigin(host, process.env.ROADWISE_AUTH_ORIGINS ?? DEFAULT_AUTH_ORIGINS.join(","));
  if (!origin) throw new Error("Sign-in is unavailable on this hostname");
  return origin;
}
