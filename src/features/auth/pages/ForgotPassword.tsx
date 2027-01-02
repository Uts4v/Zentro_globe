import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { appRoutes } from "@/shared/lib/routes";
import { usePasswordRecovery } from "../hooks/usePasswordRecovery";
import {
  CustomerAuthError,
  CustomerAuthField,
  CustomerAuthScreen,
  CustomerAuthSubmit,
  CustomerAuthSuccess,
} from "../components/CustomerAuthScreen";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const { success, busy, error, requestReset } = usePasswordRecovery();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void requestReset(email);
  };

  return (
    <CustomerAuthScreen showShowcase={false}>
      <Link
        to={appRoutes.auth}
        className="flex self-start items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> Back to sign in
      </Link>

      <div className="mt-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Password reset
        </p>
        <h1 className="font-display mt-2 text-5xl leading-[1.05] text-ink">Can&apos;t log in?</h1>
        <p className="mt-3 max-w-[300px] text-sm text-muted-foreground">
          We&apos;ll send you a link to reset your password. Check your inbox after submitting.
        </p>
      </div>

      <CustomerAuthError message={error} />
      {success ? (
        <CustomerAuthSuccess title="Check your inbox" linkLabel="Back to sign in">
          We sent a password reset link to <strong>{email}</strong>. It may take a minute to arrive.
        </CustomerAuthSuccess>
      ) : (
        <form onSubmit={handleSubmit} className="mt-10 space-y-3">
          <CustomerAuthField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@maison.com"
            icon={<Mail className="h-4 w-4" />}
            value={email}
            onChange={setEmail}
          />
          <CustomerAuthSubmit busy={busy} arrow>
            Send reset link
          </CustomerAuthSubmit>
        </form>
      )}
    </CustomerAuthScreen>
  );
}
