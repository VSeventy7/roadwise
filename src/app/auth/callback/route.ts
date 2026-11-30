import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appOrigin, authCookieOptions, CHALLENGE_COOKIE, cookieHeaderFor, getNeonSession, APP_AUTH_COOKIE, APP_OAUTH_COOKIE, remoteOwner, sessionToken, VERIFIER_PARAM } from "@/lib/auth";

export async function GET(request: Request) {
  let origin: string;
  try {
    origin = await appOrigin();
  } catch {
    return new Response("Invalid hostname", { status: 400 });
  }
  const verifier = new URL(request.url).searchParams.get(VERIFIER_PARAM);
  let denied = false;
  try {
    const store = await cookies();
    const challenge = store.get(APP_OAUTH_COOKIE)?.value;
    if (verifier && challenge) {
      const exchange = await getNeonSession("", {
        url: request.url,
        cookie: cookieHeaderFor(CHALLENGE_COOKIE, challenge),
        origin,
      });
      const token = sessionToken(exchange.setCookies);
      if (token) {
        const owner = await remoteOwner(token);
        if (owner) {
          store.set(APP_AUTH_COOKIE, token, authCookieOptions);
          store.delete(APP_OAUTH_COOKIE);
          return NextResponse.redirect(`${origin}/`, { headers: { "Cache-Control": "private, no-store" } });
        }
        denied = true;
      }
    }
    store.delete(APP_AUTH_COOKIE);
    store.delete(APP_OAUTH_COOKIE);
  } catch {
    // Deny failures without reflecting provider error text.
  }
  return NextResponse.redirect(`${origin}/login?error=${denied ? "denied" : "callback"}`, { headers: { "Cache-Control": "private, no-store" } });
}
