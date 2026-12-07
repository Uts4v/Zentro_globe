import { useState } from "react";
import { requestPasswordReset, resetPassword } from "../api/password-recovery";
import { getPasswordResetError } from "../schema/password-reset.schema";

export function usePasswordRecovery() {
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(request: () => Promise<unknown>, fallback: string) {
    setError(null);
    setBusy(true);
    try {
      await request();
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function requestReset(email: string) {
    return submit(() => requestPasswordReset(email), "Could not send a reset link.");
  }

  function confirmReset(token: string | undefined, password: string, confirmation: string) {
    const validationError = getPasswordResetError(password, confirmation);
    if (validationError) {
      setError(validationError);
      return;
    }
    return submit(() => resetPassword(token, password), "Could not update your password.");
  }

  return { success, busy, error, requestReset, confirmReset };
}
