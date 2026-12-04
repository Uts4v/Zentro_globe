// routes/auth.forgot-password.tsx — Django password reset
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

export const Route = createFileRoute("/auth/forgot-password")({
  head: () => ({ meta: [{ title: "Reset Password · Zentro" }] }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await djangoFetch(apiUrl("/auth/forgot-password/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send a reset link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      context="Account recovery"
      title="Reset your password"
      description="Enter your account email and we’ll send you a link to reset your password."
      footer={
        !success && (
          <Link to="/auth" className={authLink}>
            Back to sign in
          </Link>
        )
      }
    >
      <AuthError message={error} />
      {success ? (
        <AuthSuccess title="Check your inbox">
          We sent a password reset link to <strong>{email}</strong>. It may take a minute to arrive.
        </AuthSuccess>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AuthField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />
          <AuthSubmit busy={busy}>Send reset link</AuthSubmit>
        </form>
      )}
    </AuthScreen>
  );
}
