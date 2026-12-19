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
      <div className="mt-12">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Welcome back</p>
        <h1 className="font-editorial mt-2 text-5xl leading-[1.08] text-ink">
          Pick up where you left off.
        </h1>
        <p className="mt-3 max-w-[300px] text-sm text-muted-foreground">
          Your streak, points, and rewards are waiting.
        </p>
      </div>

      <CustomerAuthError message={error} />
      <form onSubmit={handleSubmit} className="mt-10 space-y-3">
        <CustomerAuthField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@maison.com"
          icon={<Mail className="h-4 w-4" />}
          value={email}
          onChange={setEmail}
        />
        <CustomerAuthField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          icon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={setPassword}
        />
        <CustomerAuthSubmit busy={busy}>Sign in</CustomerAuthSubmit>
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

      <Link
        to={appRoutes.forgotPassword}
        className="mt-3 text-center text-xs text-muted-foreground hover:text-ink hover:underline"
      >
        Forgot your password?
      </Link>

      <p className="mt-auto pt-8 text-center text-xs text-muted-foreground">
        New to Zentro?{" "}
        <Link
          to={appRoutes.customerSignup}
          search={{ redirect: undefined }}
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>

      <nav aria-label="Other sign-in options">
        <Link
          to={appRoutes.merchantLogin}
          search={{ redirect: undefined }}
          className="mt-3 block text-center text-xs text-muted-foreground hover:text-ink hover:underline"
        >
          Are you a business? → Merchant sign in
        </Link>
        <Link
          to={appRoutes.pos}
          className="mt-2 block text-center text-xs text-muted-foreground hover:text-ink hover:underline"
        >
          Staff member? → POS Staff sign in
        </Link>
      </nav>
    </CustomerAuthScreen>
  );
}
