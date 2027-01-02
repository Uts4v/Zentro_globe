import type { MerchantProfile } from "@/shared/lib/auth";
import { paymentQrsOf } from "../hooks/useMerchantSettings";
import { PAYMENT_METHOD_OPTIONS } from "./MerchantSettingsPresentation";

type MerchantSettingsSummaryProps = {
  profile: MerchantProfile;
  taxComponents: { name: string; rate: number }[];
  acceptedMethods: () => string[];
};

export function MerchantSettingsSummary({
  profile,
  taxComponents,
  acceptedMethods,
}: MerchantSettingsSummaryProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="mb-4 text-sm font-bold text-foreground uppercase tracking-wider">
        Configuration Summary
      </h2>
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
          <span className="text-sm text-foreground">Currency</span>
          <span className="font-medium text-sm text-foreground">
            {profile.currency_symbol} {profile.currency_code}
          </span>
        </div>
        {profile.gst_number ? (
          <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
            <span className="text-sm text-foreground">GST Number</span>
            <span className="font-medium text-sm text-foreground">{profile.gst_number}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
          <span className="text-sm text-foreground">Notification Sounds</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              (profile.notification_sound_enabled ?? true)
                ? "bg-emerald-100 text-emerald-700"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {(profile.notification_sound_enabled ?? true) ? "Enabled" : "Disabled"}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
          <span className="text-sm text-foreground">Tax Status</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              profile.tax_enabled
                ? "bg-emerald-100 text-emerald-700"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {profile.tax_enabled ? "Enabled" : "Disabled"}
          </span>
        </div>
        {profile.tax_enabled && taxComponents.length > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
            <span className="text-sm text-foreground">Tax Components</span>
            <span className="font-medium text-sm text-foreground">
              {taxComponents.map((c) => `${c.name} ${c.rate}%`).join(" + ")}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
          <span className="text-sm text-foreground">Payment Methods</span>
          <span className="font-medium text-sm text-foreground">
            {acceptedMethods()
              .map(
                (key) =>
                  profile.payment_method_labels?.[key] ||
                  PAYMENT_METHOD_OPTIONS.find((o) => o.key === key)?.label ||
                  key,
              )
              .join(", ") || "None"}
          </span>
        </div>
        {profile.payment_qr_enabled && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-mist px-4 py-3">
            <span className="shrink-0 text-sm text-foreground">Payment QRs</span>
            <span className="text-right font-medium text-sm text-foreground">
              {paymentQrsOf(profile)
                .map((qr) => qr.name || "Payment QR")
                .join(", ") || "Enabled"}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
