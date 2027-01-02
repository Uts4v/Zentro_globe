import { useState } from "react";
import { customerApi } from "../api/customer";

export function useCustomerAvatar(onSaved?: (url: string) => void) {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  async function handleUpload(publicUrl: string) {
    setSaving(true);
    setSaveError("");
    try {
      await customerApi.updateAvatar(publicUrl);
      onSaved?.(publicUrl);
    } catch (err: unknown) {
      setSaveError((err as { message?: string }).message ?? "Failed to save avatar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    try {
      await customerApi.updateAvatar("");
      onSaved?.("");
    } catch {
      /* best-effort */
    }
  }

  return { saving, saveError, handleUpload, handleClear };
}
