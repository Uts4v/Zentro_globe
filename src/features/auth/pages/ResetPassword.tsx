import { getRouteApi, Link } from "@tanstack/react-router";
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

const routeApi = getRouteApi("/auth/reset-password");

export function ResetPassword() {
  const { token } = routeApi.useSearch();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { success, busy, error, confirmReset } = usePasswordRecovery();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void confirmReset(token, password, confirm);
  };

  if (!token) {
    return (
      <AuthScreen
        context="Account recovery"
        title="Invalid reset link"
        description="Request a new link to reset your password."
      >
        <Link to={appRoutes.forgotPassword} className={authLink}>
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
