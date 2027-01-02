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

export function MerchantSignup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { signUp, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/auth/merchant/signup" });

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    const { error: err } = await googleAuth(idToken, {
      role: "merchant",
      store_name: storeName.trim() || undefined,
    });
    if (err) {
      setError(err);
      return;
    }
    navigate({ to: redirect || "/merchant", replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const { error: err } = await signUp(email, password, name, {
        role: "merchant",
        store_name: storeName,
        confirmPassword,
      });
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
      title="Register your business"
      description="Set up your store to take orders and offer loyalty rewards."
      tabs="signup"
      footer={
        <p className="text-center">
          Looking for diner rewards?{" "}
          <Link
            to={appRoutes.customerSignup}
            search={{ redirect: undefined }}
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Create a customer account
          </Link>
        </p>
      }
    >
      <AuthError message={error} />
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <AuthField
            label="Your name"
            name="name"
            autoComplete="name"
            placeholder="Alex Gurung"
            value={name}
            onChange={setName}
          />
          <AuthField
            label="Store name"
            name="storeName"
            autoComplete="organization"
            placeholder="Fir & Leaf Café"
            value={storeName}
            onChange={setStoreName}
          />
        </div>
        <AuthField
          label="Business email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@cafe.com"
          value={email}
          onChange={setEmail}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <AuthField
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create password"
            value={password}
            onChange={setPassword}
          />
          <AuthField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat password"
            value={confirmPassword}
            onChange={setConfirmPassword}
          />
        </div>
        <AuthSubmit busy={busy}>Register business</AuthSubmit>
      </form>
      <AuthGoogle label="Sign up with Google" onToken={handleGoogleToken} onError={setError} />
    </AuthScreen>
  );
}
