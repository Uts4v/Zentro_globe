import { appRoutes } from "@/shared/lib/routes";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/shared/lib/auth";
import { Lock, Mail } from "lucide-react";
import {
  CustomerAuthError,
  CustomerAuthField,
  CustomerAuthGoogle,
  CustomerAuthScreen,
  CustomerAuthSubmit,
  CustomerAuthTabs,
} from "../components/CustomerAuthScreen";

export function CustomerLogin() {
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
    <CustomerAuthScreen>
      <CustomerAuthTabs active="login" />

      <div className="mt-7">
        <h1 className="font-editorial text-[clamp(2.3rem,4.8vw,3.15rem)] leading-[1.03] tracking-tight text-ink">
          Welcome back.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to check your points, orders, and saved rewards.
        </p>
      </div>

      <CustomerAuthError message={error} />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <CustomerAuthField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          icon={<Mail className="h-4 w-4" />}
          value={email}
          onChange={setEmail}
        />
        <CustomerAuthField
          label="Password"
          labelAction={
            <Link
              to={appRoutes.forgotPassword}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-ink hover:underline"
            >
              Forgot password?
            </Link>
          }
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          icon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={setPassword}
        />
        <CustomerAuthSubmit busy={busy} arrow>
          Sign in
        </CustomerAuthSubmit>
      </form>

      <CustomerAuthGoogle
        label="Continue with Google"
        onToken={handleGoogleToken}
        onError={setError}
      />
      {googleBusy && (
        <p role="status" className="mt-3 text-center text-xs text-muted-foreground">
          Signing you in with Google…
        </p>
      )}

      <nav
        aria-label="Other sign-in options"
        className="mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border/70 pt-5 text-xs text-muted-foreground"
      >
        <Link
          to={appRoutes.merchantLogin}
          search={{ redirect: undefined }}
          className="font-medium transition-colors hover:text-ink hover:underline"
        >
          Merchant sign in
        </Link>
        <span aria-hidden="true" className="text-border">
          •
        </span>
        <Link
          to={appRoutes.pos}
          className="font-medium transition-colors hover:text-ink hover:underline"
        >
          POS staff sign in
        </Link>
      </nav>
    </CustomerAuthScreen>
  );
}
