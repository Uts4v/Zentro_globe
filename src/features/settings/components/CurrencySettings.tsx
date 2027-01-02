import type { MerchantProfile } from "@/shared/lib/auth";
import { CURRENCIES } from "@/shared/lib/currency";
import { Store } from "lucide-react";

type CurrencySettingsProps = {
  profile: MerchantProfile;
  handleCurrencyChange: (code: string) => void;
};

export function CurrencySettings({ profile, handleCurrencyChange }: CurrencySettingsProps) {
  return (
    <section
      id="settings-currency"
      className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="flex items-center gap-2 mb-4">
        <Store className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Currency</h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Set the currency used across POS, invoices, receipts, reports, and analytics.
      </p>
      <div>
        <label className="mb-1 block text-xs text-muted-foreground">Currency</label>
        <select
          value={profile.currency_code || "NPR"}
          onChange={(e) => handleCurrencyChange(e.target.value)}
          className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="rounded-xl bg-mist px-4 py-2">
          <span className="text-lg font-bold text-foreground">
            {profile.currency_symbol || "Rs"}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {profile.currency_code || "NPR"} — This symbol will appear on all prices, invoices, and
          reports
        </span>
      </div>
    </section>
  );
}
