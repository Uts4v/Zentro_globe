import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { appRoutes } from "@/shared/lib/routes";
import { usePasswordRecovery } from "../hooks/usePasswordRecovery";
import {
  AuthError,
  AuthField,
  AuthScreen,
  AuthSubmit,
  AuthSuccess,
  authLink,
} from "@/features/auth/components/AuthScreen";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const { success, busy, error, requestReset } = usePasswordRecovery();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void requestReset(email);
  };

  return (
    <AuthScreen
      context="Account recovery"
      title="Reset your password"
      description="Enter your account email and we’ll send you a link to reset your password."
      footer={
        !success && (
          <Link to={appRoutes.auth} className={authLink}>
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
