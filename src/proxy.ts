import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "roadwise-auth";
const SESSION_COOKIE = "__Secure-neon-auth.session_token";

// Refresh cookies only. Authorization stays in the page and every API route.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  response.headers.set("Cache-Control", "private, no-store");
  const base = process.env.NEON_AUTH_BASE_URL;
  const token = request.cookies.get(COOKIE)?.value;
  if (!base || !token) return response;
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/get-session`, {
      headers: { Cookie: `${SESSION_COOKIE}=${token}`, Origin: request.nextUrl.origin },
      cache: "no-store",
    });
    const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const header of setCookies) {
      const pair = header.split(";", 1)[0];
      const at = pair.indexOf("=");
      if (at < 0 || pair.slice(0, at) !== SESSION_COOKIE) continue;
      const refreshed = decodeURIComponent(pair.slice(at + 1));
      if (!refreshed || refreshed === token) continue;
      request.cookies.set(COOKIE, refreshed);
      response = NextResponse.next({ request });
      response.cookies.set(COOKIE, refreshed, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
      response.headers.set("Cache-Control", "private, no-store");
    }
  } catch {
    // The server guard will deny an invalid session.
  }
  return response;
}

export const config = { matcher: ["/", "/login"] };
