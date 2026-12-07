import type { TableOrderContext } from "@/shared/lib/store";
import { Link } from "@tanstack/react-router";
import { Sparkles, ShoppingBag, Gift, Trophy, ArrowLeftRight } from "lucide-react";
import { type MerchantProfile } from "@/shared/types/api.types";

type MerchantDashboardActionsProps = {
  activeTable: TableOrderContext | null;
  slug: string;
  merchant: MerchantProfile;
};

export function MerchantDashboardActions({
  activeTable,
  slug,
  merchant,
}: MerchantDashboardActionsProps) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-3">
      {activeTable && activeTable.merchantSlug === slug ? (
        <Link
          to="/m/$slug/table/$token"
          params={{ slug, token: activeTable.tableToken }}
          className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
        >
          <div
            className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
            style={{
              background: merchant.store_theme_color
                ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
                : "var(--muted)",
              color: merchant.store_theme_color || "var(--ember)",
            }}
          >
            <ShoppingBag className="h-5 w-5" />
          </div>
          <span className="text-sm font-medium text-foreground">Table Menu</span>
          <span className="text-[11px] text-muted-foreground">
            Order at {activeTable.tableName}
          </span>
        </Link>
      ) : (
        <Link
          to="/menu"
          className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
        >
          <div
            className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
            style={{
              background: merchant.store_theme_color
                ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
                : "var(--muted)",
              color: merchant.store_theme_color || "var(--ember)",
            }}
          >
            <ShoppingBag className="h-5 w-5" />
          </div>
          <span className="text-sm font-medium text-foreground">Order</span>
          <span className="text-[11px] text-muted-foreground">Browse menu</span>
        </Link>
      )}
      <Link
        to="/loyalty"
        className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
      >
        <div
          className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
          style={{
            background: merchant.store_theme_color
              ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
              : "var(--muted)",
            color: merchant.store_theme_color || "var(--ember)",
          }}
        >
          <Sparkles className="h-5 w-5" />
        </div>
        <span className="text-sm font-medium text-foreground">Loyalty</span>
        <span className="text-[11px] text-muted-foreground">Punch card & missions</span>
      </Link>
      <Link
        to="/rewards"
        className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
      >
        <div
          className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
          style={{
            background: merchant.store_theme_color
              ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
              : "var(--muted)",
            color: merchant.store_theme_color || "var(--ember)",
          }}
        >
          <Gift className="h-5 w-5" />
        </div>
        <span className="text-sm font-medium text-foreground">Rewards</span>
        <span className="text-[11px] text-muted-foreground">Redeem points</span>
      </Link>
      <Link
        to="/leaderboard"
        className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
      >
        <div
          className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
          style={{
            background: merchant.store_theme_color
              ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
              : "var(--muted)",
            color: merchant.store_theme_color || "var(--ember)",
          }}
        >
          <Trophy className="h-5 w-5" />
        </div>
        <span className="text-sm font-medium text-foreground">Leaderboard</span>
        <span className="text-[11px] text-muted-foreground">Top customers</span>
      </Link>
      <Link
        to="/transfers"
        search={{ code: undefined }}
        className="glass flex flex-col items-start gap-2 rounded-2xl p-4 transition-transform active:scale-[0.98]"
      >
        <div
          className="grid h-9 w-9 place-items-center rounded-xl transition-colors duration-300"
          style={{
            background: merchant.store_theme_color
              ? `var(--merchant-light, ${merchant.store_theme_color}1a)`
              : "var(--muted)",
            color: merchant.store_theme_color || "var(--ember)",
          }}
        >
          <ArrowLeftRight className="h-5 w-5" />
        </div>
        <span className="text-sm font-medium text-foreground">Transfer</span>
        <span className="text-[11px] text-muted-foreground">Send & receive points</span>
      </Link>
    </div>
  );
}
