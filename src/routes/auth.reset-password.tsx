// routes/auth.reset-password.tsx — Django password reset (token from email link)
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { apiUrl, djangoFetch } from "@/lib/django-api-base";
import {
  AuthError,
  AuthField,
  AuthScreen,
  AuthSubmit,
  AuthSuccess,
  authLink,
} from "@/components/auth/AuthScreen";

export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: (s.token as string) || "",
  }),
  head: () => ({ meta: [{ title: "Set New Password · Zentro" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const { token } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      await djangoFetch(apiUrl("/auth/reset-password/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <AuthScreen
        context="Account recovery"
        title="Invalid reset link"
        description="Request a new link to reset your password."
      >
        <Link to="/auth/forgot-password" className={authLink}>
          Request a new link
        </Link>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      context="Account recovery"
      title="Set a new password"
      description="Use at least 8 characters for your new password."
    >
      <AuthError message={error} />
      {success ? (
        <AuthSuccess title="Password updated">
          You can now sign in with your new password.
        </AuthSuccess>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AuthField
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
          />
          <AuthField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={setConfirm}
          />
          <AuthSubmit busy={busy}>Update password</AuthSubmit>
        </form>
      )}
    </AuthScreen>
  );
}
