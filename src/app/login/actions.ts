"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appOrigin, authCookieOptions, CHALLENGE_COOKIE, cookieValue, APP_AUTH_COOKIE, APP_OAUTH_COOKIE, neonAuthUrl, setCookiesOf } from "@/lib/auth";

export async function signInWithGoogle() {
  let url: string | null = null;
  try {
    const origin = await appOrigin();
    const response = await fetch(`${neonAuthUrl()}/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        provider: "google",
        callbackURL: `${origin}/auth/callback`,
        disableRedirect: true,
        loginHint: process.env.APP_ALLOWED_GOOGLE_EMAIL!,
      }),
      cache: "no-store",
    });
    const setCookies = setCookiesOf(response);
    const challenge = cookieValue(setCookies, [CHALLENGE_COOKIE, "__Secure-neon-auth.session_challange"]);
    const store = await cookies();
    if (challenge) store.set(APP_OAUTH_COOKIE, challenge, authCookieOptions);
    else store.delete(APP_OAUTH_COOKIE);
    const data = await response.json().catch(() => null) as { url?: string } | null;
    const candidate = data?.url ?? response.headers.get("location");
    if (response.ok && candidate && new URL(candidate).protocol === "https:") url = candidate;
  } catch {
    // Show a safe error, not provider secrets or internal configuration.
  }
  redirect(url ?? "/login?error=unavailable");
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(APP_AUTH_COOKIE)?.value;
  try {
    await fetch(`${neonAuthUrl()}/sign-out`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Cookie: `__Secure-neon-auth.session_token=${token}` } : {}) },
      cache: "no-store",
    });
  } catch {
    // Clear local cookies even if the remote sign-out fails.
  }
  store.delete(APP_AUTH_COOKIE);
  store.delete(APP_OAUTH_COOKIE);
  redirect("/login");
}
