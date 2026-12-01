import { authConfigured, getOwner } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GoogleLoginButton } from "@/components/ui/google-login-button";
import { signInWithGoogle, signOut } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const owner = await getOwner();
  const { error } = await searchParams;
  const configured = authConfigured();
  const message = !configured
    ? "Sign-in is being configured. Please try again shortly."
    : error === "denied"
      ? "This Google account is not allowed. Choose the owner's Google account."
      : error
        ? "Sign-in couldn't be completed. Please try again."
        : null;

  return (
    <main className="ui-login-page">
      <Card>
        <CardHeader>
          <p className="ui-login-brand">ROADWISE</p>
          <CardTitle>Know the road.</CardTitle>
          <CardDescription>Sign in with the owner&apos;s Google account to practise. Other accounts are denied.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={owner ? signOut : signInWithGoogle}>
            {owner ? (
              <Button type="submit" variant="outline" fullWidth>Sign out</Button>
            ) : (
              <GoogleLoginButton disabled={!configured} />
            )}
          </form>
          {message && <p role="status" className="ui-login-status">{message}</p>}
        </CardContent>
      </Card>
    </main>
  );
}
