import type { MerchantProfile } from "@/shared/lib/auth";
import { Plus, Trash2, Zap } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

const TAX_PRESETS: Record<string, Array<{ name: string; rate: number }>> = {
  nepal: [{ name: "VAT", rate: 13 }],
  india: [
    { name: "CGST", rate: 9 },
    { name: "SGST", rate: 9 },
  ],
  india_igst: [{ name: "IGST", rate: 18 }],
  singapore: [{ name: "GST", rate: 9 }],
  australia: [{ name: "GST", rate: 10 }],
  custom: [],
};
const TAX_POLICY_LABELS: Record<string, string> = {
  legacy: "Tax on the full price, before discounts",
  exclusive: "Tax added at checkout on the discounted amount",
  inclusive: "Menu prices include tax",
};

type TaxSettingsProps = {
  totalTaxRate: number;
  setProfile: Dispatch<SetStateAction<MerchantProfile | null>>;
  profile: MerchantProfile;
  applyPreset: (preset: Array<{ name: string; rate: number }>) => void;
  taxComponents: { name: string; rate: number }[];
  updateTaxComponent: (index: number, field: "name" | "rate", value: string) => void;
  removeTaxComponent: (index: number) => void;
  addTaxComponent: () => void;
};

export function TaxSettings({
  totalTaxRate,
  setProfile,
  profile,
  applyPreset,
  taxComponents,
  updateTaxComponent,
  removeTaxComponent,
  addTaxComponent,
}: TaxSettingsProps) {
  return (
    <section
      id="settings-tax"
      className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-foreground uppercase tracking-wider">
            Tax Configuration
          </span>
          {totalTaxRate > 0 && (
            <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-medium text-ink">
              Total: {totalTaxRate}%
            </span>
          )}
        </div>
        <button
          onClick={() => setProfile((p) => (p ? { ...p, tax_enabled: !p.tax_enabled } : p))}
          role="switch"
          aria-checked={profile.tax_enabled}
          aria-label="Enable tax"
          className={`relative h-6 w-11 rounded-full transition-colors ${
            profile.tax_enabled ? "bg-ink" : "bg-border"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${
              profile.tax_enabled ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>

      <p className="mb-4 text-xs text-muted-foreground">
        {profile.tax_enabled
          ? "Tax is enabled. Configured tax will be applied to all new orders."
          : "Tax is disabled. No tax will be calculated on orders."}
      </p>

      {profile.tax_enabled && (
        <>
          {/* Presets */}
          <div className="mb-4">
            <label className="mb-2 block text-xs text-muted-foreground">Quick Setup</label>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "nepal", label: "Nepal VAT 13%" },
                { key: "india", label: "India GST 9+9%" },
                { key: "india_igst", label: "India IGST 18%" },
                { key: "singapore", label: "Singapore GST 9%" },
                { key: "australia", label: "Australia GST 10%" },
                { key: "custom", label: "Custom" },
              ].map((preset) => (
                <button
                  key={preset.key}
                  onClick={() => applyPreset(TAX_PRESETS[preset.key] || [])}
                  className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors"
                >
                  <Zap className="h-3 w-3" />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tax components */}
          <div className="space-y-3">
            {taxComponents.map((comp, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Name (e.g. VAT, GST)"
                  value={comp.name}
                  onChange={(e) => updateTaxComponent(idx, "name", e.target.value)}
                  className="flex-1 rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
                <div className="relative w-24">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={comp.rate || ""}
                    onChange={(e) => updateTaxComponent(idx, "rate", e.target.value)}
                    className="w-full rounded-xl border border-border bg-muted/50 px-3 py-2 pr-7 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    %
                  </span>
                </div>
                <button
                  onClick={() => removeTaxComponent(idx)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  aria-label={`Remove ${comp.name || "tax component"}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <button
              onClick={addTaxComponent}
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border py-2 text-xs font-medium text-muted-foreground hover:bg-muted/30 hover:text-foreground transition-colors"
            >
              <Plus className="h-3 w-3" />
              Add tax component
            </button>
          </div>
        </>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Tax calculation:{" "}
        <span className="font-medium text-foreground">
          {TAX_POLICY_LABELS[profile.tax_policy ?? "exclusive"] ?? TAX_POLICY_LABELS.exclusive}
        </span>
        . This depends on your country's tax rules and is set by Zentro support.
      </p>
    </section>
  );
}
