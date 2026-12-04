// routes/auth.merchant.login.tsx — Merchant sign-in only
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

export const Route = createFileRoute("/auth/merchant/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) || undefined,
  }),
  head: () => ({ meta: [{ title: "Merchant Sign In · Zentro" }] }),
  component: MerchantLogin,
});

function MerchantLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { signIn, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth/merchant/login" });

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    const { error: err } = await googleAuth(idToken, { role: "merchant" });
    if (err) {
      setError(err);
      return;
    }
    navigate({ to: redirect || "/merchant", replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const { error: err } = await signIn(email, password, { role: "merchant" });
      if (err) {
        setError(err);
        return;
      }
      navigate({ to: redirect || "/merchant", replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      context="Merchant account"
      title="Merchant sign in"
      description="Manage your store, orders, and loyalty program."
      footer={
        <>
          <p className="flex flex-wrap items-center gap-x-2">
            New to Zentro?
            <Link to="/auth/merchant/signup" search={{ redirect: undefined }} className={authLink}>
              Register your business
            </Link>
          </p>
          <nav aria-label="Other sign-in options" className="flex flex-wrap gap-x-5">
            <Link to="/auth/login" search={{ redirect: undefined }} className={authLink}>
              Customer sign in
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
          label="Business email"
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
    </AuthScreen>
  );
}
