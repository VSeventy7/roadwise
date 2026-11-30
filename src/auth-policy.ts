// Authorization policy for the owner gate. Never pass cookie-supplied user
// data here: callers must resolve the user through Neon Auth first.

export type AuthUser = {
  email?: string;
  email_confirmed_at?: string;
  is_anonymous?: boolean;
  app_metadata: { provider?: string; providers?: string[] };
};

export const DEFAULT_AUTH_ORIGINS = ["https://roadwise.sv7.online","http://localhost:3100"] as const;

export function isAllowedOwner(user: AuthUser | null, allowedEmail: string | undefined): boolean {
  const expected = allowedEmail?.trim().toLowerCase();
  return Boolean(
    expected &&
      user &&
      !user.is_anonymous &&
      user.email_confirmed_at &&
      user.app_metadata.provider === "google" &&
      user.email?.toLowerCase() === expected,
  );
}

export function allowedAppOrigin(host: string | null, configured: string | undefined): string | null {
  if (!host || !configured) return null;
  for (const entry of configured.split(",")) {
    try {
      const url = new URL(entry.trim());
      if (
        url.host === host.toLowerCase() &&
        !url.username &&
        !url.password &&
        url.pathname === "/" &&
        !url.search &&
        !url.hash &&
        (url.protocol === "https:" ||
          (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
      )
        return url.origin;
    } catch {
      // Ignore invalid configured origins; never trust the request host alone.
    }
  }
  return null;
}
