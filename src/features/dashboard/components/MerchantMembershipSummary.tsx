import { Flame, Sparkles } from "lucide-react";
import { type MerchantProfile, type CustomerMerchantWallet } from "@/shared/types/api.types";

type MerchantMembershipSummaryProps = {
  merchant: MerchantProfile;
  points: number;
  tier: string;
  streak: number;
  wallet: CustomerMerchantWallet | null;
};

export function MerchantMembershipSummary({
  merchant,
  points,
  tier,
  streak,
  wallet,
}: MerchantMembershipSummaryProps) {
  return (
    <div className="glass-strong relative mt-8 overflow-hidden rounded-[28px] p-6">
      {/* Subtle merchant color accent blob */}
      {merchant.store_theme_color && (
        <div
          className="absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-20 blur-3xl transition-colors duration-500"
          style={{ background: merchant.store_theme_color }}
        />
      )}
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            Your balance
          </p>
          <p className="font-display mt-1 text-5xl text-foreground">{points}</p>
          <p className="text-sm text-muted-foreground">points at {merchant.business_name}</p>
        </div>
        <span
          className="rounded-full px-3 py-1 text-xs font-medium capitalize text-white transition-colors duration-300"
          style={{ background: merchant.store_theme_color || "var(--ink)" }}
        >
          {tier}
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-300"
          style={
            merchant.store_theme_color
              ? {
                  background: `var(--merchant-light, ${merchant.store_theme_color}1a)`,
                  color: merchant.store_theme_color,
                }
              : {}
          }
        >
          <Flame className="h-3 w-3" /> {streak}-day streak
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-300"
          style={
            merchant.store_theme_color
              ? {
                  background: `var(--merchant-light, ${merchant.store_theme_color}1a)`,
                  color: merchant.store_theme_color,
                }
              : {}
          }
        >
          <Sparkles className="h-3 w-3" /> {wallet?.lifetime_points ?? 0} lifetime
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-300"
          style={
            merchant.store_theme_color
              ? {
                  background: `var(--merchant-light, ${merchant.store_theme_color}1a)`,
                  color: merchant.store_theme_color,
                }
              : {}
          }
        >
          {wallet?.order_count ?? 0} orders here
        </span>
      </div>
    </div>
  );
}
