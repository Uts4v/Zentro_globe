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
  authLink,
} from "@/features/auth/components/AuthScreen";

export function MerchantLogin() {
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
            <Link to={appRoutes.merchantSignup} search={{ redirect: undefined }} className={authLink}>
              Register your business
            </Link>
          </p>
          <nav aria-label="Other sign-in options" className="flex flex-wrap gap-x-5">
            <Link to={appRoutes.customerLogin} search={{ redirect: undefined }} className={authLink}>
              Customer sign in
            </Link>
            <Link to={appRoutes.pos} className={authLink}>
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
        <Link to={appRoutes.forgotPassword} className={authLink}>
          Forgot your password?
        </Link>
      </div>
      <AuthGoogle label="Continue with Google" onToken={handleGoogleToken} onError={setError} />
    </AuthScreen>
  );
}
