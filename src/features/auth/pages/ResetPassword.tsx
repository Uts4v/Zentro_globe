import { getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Lock } from "lucide-react";
import { appRoutes } from "@/shared/lib/routes";
import { usePasswordRecovery } from "../hooks/usePasswordRecovery";
import {
  CustomerAuthError,
  CustomerAuthField,
  CustomerAuthScreen,
  CustomerAuthSubmit,
  CustomerAuthSuccess,
} from "../components/CustomerAuthScreen";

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
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center px-5">
        <h1 className="text-sm text-destructive">Invalid reset link.</h1>
        <Link to={appRoutes.forgotPassword} className="mt-4 text-xs text-ink underline">
          Request a new link
        </Link>
      </main>
    );
  }

  return (
    <CustomerAuthScreen showShowcase={false}>
      <div className="mt-4">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">New password</p>
        <h1 className="font-display mt-2 text-5xl leading-[1.05] text-ink">
          Set your new
          <br />
          password.
        </h1>
      </div>

      <CustomerAuthError message={error} />
      {success ? (
        <CustomerAuthSuccess title="Password updated!" linkLabel="Sign in">
          You can now sign in with your new password.
        </CustomerAuthSuccess>
      ) : (
        <form onSubmit={handleSubmit} className="mt-10 space-y-3">
          <CustomerAuthField
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            icon={<Lock className="h-4 w-4" />}
            value={password}
            onChange={setPassword}
          />
          <CustomerAuthField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            icon={<Lock className="h-4 w-4" />}
            value={confirm}
            onChange={setConfirm}
          />
          <CustomerAuthSubmit busy={busy} arrow>
            Update password
          </CustomerAuthSubmit>
        </form>
      )}
    </CustomerAuthScreen>
  );
}
