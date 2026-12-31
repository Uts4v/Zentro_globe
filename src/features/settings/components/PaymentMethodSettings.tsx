import type { MerchantProfile } from "@/shared/lib/auth";
import { Zap } from "lucide-react";
import { hasPaymentQr } from "../hooks/useMerchantSettings";
import { PAYMENT_METHOD_OPTIONS } from "./MerchantSettingsPresentation";

type PaymentMethodSettingsProps = {
  acceptedMethods: () => string[];
  profile: MerchantProfile;
  togglePaymentMethod: (key: string) => void;
  setPaymentLabel: (key: string, value: string) => void;
};

export function PaymentMethodSettings({
  acceptedMethods,
  profile,
  togglePaymentMethod,
  setPaymentLabel,
}: PaymentMethodSettingsProps) {
  return (
    <section
      id="settings-payments"
      className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="mb-1 flex items-center gap-2">
        <Zap className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
          Payment Methods
        </h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Staff record what the customer paid in cash. Zentro never contacts a payment provider, so no
        terminal or gateway is required.
      </p>

      <div className="space-y-2">
        {PAYMENT_METHOD_OPTIONS.map((option) => {
          const on = acceptedMethods().includes(option.key);
          const custom = profile.payment_method_labels?.[option.key];
          return (
            <div
              key={option.key}
              className={`rounded-2xl border px-4 py-3 transition-colors ${
                on ? "border-ink bg-ink/3" : "border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <label className="flex flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => togglePaymentMethod(option.key)}
                    className="h-4 w-4 rounded border-border accent-ink"
                  />
                  <span className="text-sm font-medium text-foreground">
                    {custom || option.label}
                  </span>
                </label>
                {on && (
                  <input
                    value={custom ?? ""}
                    onChange={(e) => setPaymentLabel(option.key, e.target.value)}
                    placeholder={option.label}
                    maxLength={30}
                    className="w-32 rounded-lg border border-border bg-mist/50 px-2.5 py-1 text-xs text-foreground focus:border-ink focus:outline-none"
                  />
                )}
              </div>
              {on && "needsQr" in option && option.needsQr && !hasPaymentQr(profile) && (
                <p className="mt-2 pl-7 text-[11px] text-amber-700">
                  Add a payment QR below before saving.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
