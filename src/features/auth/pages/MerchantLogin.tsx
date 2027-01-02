import { appRoutes } from "@/shared/lib/routes";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/shared/lib/auth";
import {
  AuthError,
  AuthField,
  AuthGoogle,
  AuthScreen,
  AuthSubmit,
} from "@/features/auth/components/AuthScreen";

export function MerchantLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const { signIn, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth/merchant/login" });

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    setGoogleBusy(true);
    try {
      const { error: err } = await googleAuth(idToken, { role: "merchant" });
      if (err) {
        setError(err);
        return;
      }
      navigate({ to: redirect || "/merchant", replace: true });
    } finally {
      setGoogleBusy(false);
    }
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
      tabs="login"
      footer={
        <nav aria-label="Other sign-in options" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link to={appRoutes.customerLogin} search={{ redirect: undefined }} className="font-medium transition-colors hover:text-foreground hover:underline">
            Customer sign in
          </Link>
          <span aria-hidden="true" className="text-border">•</span>
          <Link to={appRoutes.pos} className="font-medium transition-colors hover:text-foreground hover:underline">
            POS staff sign in
          </Link>
        </nav>
      }
    >
      <AuthError message={error} />
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <AuthField
          label="Business email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@cafe.com"
          value={email}
          onChange={setEmail}
        />
        <AuthField
          label="Password"
          labelAction={
            <Link
              to={appRoutes.forgotPassword}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          }
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={setPassword}
        />
        <AuthSubmit busy={busy}>Sign in</AuthSubmit>
      </form>
      <AuthGoogle label="Continue with Google" onToken={handleGoogleToken} onError={setError} />
      {googleBusy && (
        <p role="status" className="mt-3 text-center text-xs text-muted-foreground">
          Signing you in with Google…
        </p>
      )}
    </AuthScreen>
  );
}
