// routes/auth.login.tsx — Customer sign-in only
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  AuthError,
  AuthField,
  AuthGoogle,
  AuthScreen,
  AuthSubmit,
  authLink,
} from "@/components/auth/AuthScreen";

export const Route = createFileRoute("/auth/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Customer Sign In · Zentro" }] }),
  component: CustomerLogin,
});

function CustomerLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const { signIn, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth/login" });

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    setGoogleBusy(true);
    const { error: err } = await googleAuth(idToken, { role: "customer" });
    setGoogleBusy(false);
    if (err) {
      setError(err);
      return;
    }
    navigate({ to: redirect || "/", replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const { error: err } = await signIn(email, password, { role: "customer" });
      if (err) {
        setError(err);
        return;
      }
      navigate({ to: redirect || "/", replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      context="Customer account"
      title="Customer sign in"
      description="Access your points, rewards, and orders."
      footer={
        <>
          <p className="flex flex-wrap items-center gap-x-2">
            New to Zentro?
            <Link to="/auth/signup" search={{ redirect: undefined }} className={authLink}>
              Create an account
            </Link>
          </p>
          <nav aria-label="Other sign-in options" className="flex flex-wrap gap-x-5">
            <Link to="/auth/merchant/login" search={{ redirect: undefined }} className={authLink}>
              Merchant sign in
            </Link>
            <Link to="/pos" className={authLink}>
              POS staff sign in
            </Link>
          </nav>
        </>
      }
    >
      <AuthError message={error} />
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <AuthField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
        />
        <AuthField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <AuthSubmit busy={busy}>Sign in</AuthSubmit>
      </form>
      <div className="flex justify-end text-sm">
        <Link to="/auth/forgot-password" className={authLink}>
          Forgot your password?
        </Link>
      </div>
      <AuthGoogle label="Continue with Google" onToken={handleGoogleToken} onError={setError} />
      {googleBusy && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Signing you in with Google…
        </p>
      )}
    </AuthScreen>
  );
}
