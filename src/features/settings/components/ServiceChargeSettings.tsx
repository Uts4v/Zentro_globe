import type { MerchantProfile } from "@/shared/lib/auth";
import type { Dispatch, SetStateAction } from "react";

type ServiceChargeSettingsProps = {
  profile: MerchantProfile;
  setProfile: Dispatch<SetStateAction<MerchantProfile | null>>;
};

export function ServiceChargeSettings({ profile, setProfile }: ServiceChargeSettingsProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="mb-1 text-sm font-bold text-foreground uppercase tracking-wider">
        Service Charge
      </h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Added to the bill as a percentage of the order after discounts. Set 0 to turn it off.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative w-28">
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            aria-label="Service charge percent"
            value={profile.service_charge_percent ?? ""}
            onChange={(e) =>
              setProfile((p) => (p ? { ...p, service_charge_percent: e.target.value } : p))
            }
            className="w-full rounded-xl border border-border bg-muted/50 px-3 py-2 pr-7 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            %
          </span>
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={profile.service_charge_dine_in_only ?? true}
            onChange={(e) =>
              setProfile((p) => (p ? { ...p, service_charge_dine_in_only: e.target.checked } : p))
            }
          />
          Dine-in orders only
        </label>
      </div>
    </section>
  );
}
