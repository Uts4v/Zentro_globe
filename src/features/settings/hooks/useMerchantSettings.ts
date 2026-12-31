import { useEffect, useState } from "react";
import { useAuth, type MerchantProfile, type PaymentQrEntry } from "@/shared/lib/auth";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { setMerchantNotificationSoundEnabled } from "@/shared/lib/notification-sound";

export const MAX_PAYMENT_QRS = 10;

export type EditablePaymentQr = {
  id: string;
  url: string;
  name: string;
  account_name: string;
  instructions: string;
};

export function newPaymentQrId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `qr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizePaymentQr(
  entry: Partial<PaymentQrEntry> | null | undefined,
  index: number,
): EditablePaymentQr | null {
  const url = typeof entry?.url === "string" ? entry.url.trim() : "";
  if (!url) return null;
  return {
    id: entry?.id?.trim() || `qr-${index + 1}`,
    url,
    name: entry?.name?.trim() ?? "",
    account_name: entry?.account_name?.trim() ?? "",
    instructions: entry?.instructions?.trim() ?? "",
  };
}

type PaymentQrSource = {
  payment_qrs?: PaymentQrEntry[] | null;
  payment_qr_url?: string | null;
  payment_qr_name?: string | null;
  payment_qr_instructions?: string | null;
  payment_qr_account_name?: string | null;
};

export function paymentQrsOf(source: PaymentQrSource): EditablePaymentQr[] {
  const stored = Array.isArray(source.payment_qrs)
    ? source.payment_qrs
        .map((entry, index) => normalizePaymentQr(entry, index))
        .filter((qr): qr is EditablePaymentQr => qr !== null)
    : [];
  if (stored.length > 0) return stored;
  if (source.payment_qr_url) {
    const legacy = normalizePaymentQr(
      {
        id: "legacy",
        url: source.payment_qr_url,
        name: source.payment_qr_name,
        account_name: source.payment_qr_account_name,
        instructions: source.payment_qr_instructions,
      },
      0,
    );
    return legacy ? [legacy] : [];
  }
  return [];
}

export function hasPaymentQr(source: PaymentQrSource): boolean {
  return paymentQrsOf(source).length > 0;
}

export function paymentConfigOf(source: {
  payment_methods_configured?: boolean;
  accepted_payment_methods?: string[];
  payment_method_labels?: Record<string, string>;
  payment_qr_enabled?: boolean;
  payment_qrs?: PaymentQrEntry[] | null;
  payment_qr_url?: string | null;
  payment_qr_name?: string | null;
  payment_qr_instructions?: string | null;
  payment_qr_account_name?: string | null;
}) {
  return {
    payment_methods_configured: source.payment_methods_configured,
    accepted_payment_methods: source.accepted_payment_methods,
    payment_method_labels: source.payment_method_labels,
    payment_qr_enabled: source.payment_qr_enabled,
    payment_qrs: source.payment_qrs,
    payment_qr_url: source.payment_qr_url,
    payment_qr_name: source.payment_qr_name,
    payment_qr_instructions: source.payment_qr_instructions,
    payment_qr_account_name: source.payment_qr_account_name,
  };
}

export function useMerchantSettings() {
  const { merchantProfile, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<MerchantProfile | null>(merchantProfile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (merchantProfile) setProfile(merchantProfile);
  }, [merchantProfile]);

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const paymentQrs = paymentQrsOf(profile);
      const payload = {
        tax_enabled: profile.tax_enabled,
        tax_rate_percent: profile.tax_rate_percent,
        tax_components: profile.tax_components,
        service_charge_percent: profile.service_charge_percent ?? "0",
        service_charge_dine_in_only: profile.service_charge_dine_in_only ?? true,
        currency_code: profile.currency_code,
        currency_symbol: profile.currency_symbol,
        notification_sound_enabled: profile.notification_sound_enabled ?? true,
        gst_number: profile.gst_number?.trim() ?? "",
        receipt_footer_text: profile.receipt_footer_text?.trim() ?? "",
        accepted_payment_methods: profile.accepted_payment_methods,
        payment_method_labels: profile.payment_method_labels,
        payment_qrs: paymentQrs,
        payment_qr_enabled: profile.payment_qr_enabled ?? false,
      } satisfies Parameters<typeof merchantApi.update>[0];
      if (paymentQrs.length > MAX_PAYMENT_QRS) {
        setError(`You can add up to ${MAX_PAYMENT_QRS} payment QRs.`);
        setSaving(false);
        return;
      }
      // Never let the serializer's cross-field validation surprise the merchant
      // after they hit save: QR requires an image, and at least one tender.
      if (
        paymentQrs.length === 0 &&
        (payload.payment_qr_enabled || payload.accepted_payment_methods?.includes("bank_qr"))
      ) {
        setError("Upload a payment QR image before enabling QR payment.");
        setSaving(false);
        return;
      }
      if (!payload.accepted_payment_methods?.length) {
        setError("Enable at least one payment method.");
        setSaving(false);
        return;
      }
      const updated = await merchantApi.update(payload);
      setProfile((p) =>
        p
          ? {
              ...p,
              ...paymentConfigOf(updated),
              notification_sound_enabled:
                updated.notification_sound_enabled ?? p.notification_sound_enabled,
            }
          : p,
      );
      setMerchantNotificationSoundEnabled(updated.notification_sound_enabled);
      if (refreshProfile) await refreshProfile();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: unknown) {
      setError((e as { message?: string } | null)?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return { profile, setProfile, saving, saved, error, setError, handleSave };
}
