import { Flame, Sparkles } from "lucide-react";
import { type WalletView } from "./CustomerLoyaltyPresentation";

type CustomerLoyaltySummaryProps = {
  displayTier: string;
  walletLoading: boolean;
  displayPoints: number;
  displayStreak: number;
  walletView: WalletView;
  displayName: string;
};

export function CustomerLoyaltySummary({
  displayTier,
  walletLoading,
  displayPoints,
  displayStreak,
  walletView,
  displayName,
}: CustomerLoyaltySummaryProps) {
  return (
    <section className="px-5">
      <div className="relative overflow-hidden rounded-[32px] bg-slate-900 dark:bg-slate-800 p-7 text-white shadow-ember">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full gradient-ember opacity-50 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex items-start justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-white/60">Loyalty Card</p>
            <p className="mt-1 font-display text-3xl">Zentro Rewards</p>
          </div>
          <div className="glass-strong rounded-full px-3 py-1.5 text-[10px] font-medium uppercase tracking-widest text-foreground">
            {displayTier}
          </div>
        </div>

        <div className="relative mt-10">
          <p className="text-xs text-white/60">Points balance</p>
          {walletLoading ? (
            <div className="mt-1 h-16 w-32 animate-pulse rounded-2xl bg-white/10" />
          ) : (
            <p className="font-display mt-1 text-[72px] leading-none tracking-tight">
              {displayPoints.toLocaleString()}
            </p>
          )}
          <p className="mt-1 text-xs text-white/60">
            ≈ {Math.floor(displayPoints / 80)} free drinks available
          </p>
        </div>

        {/* FIX: grid now has both columns and is properly closed */}
        <div className="relative mt-8 grid grid-cols-2 gap-3">
          {/* Streak */}
          <div className="rounded-2xl bg-white/8 p-3 backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-white/60">
              <Flame className="h-3 w-3 text-ember" /> Streak
            </div>
            {walletLoading ? (
              <div className="mt-1 h-8 w-20 animate-pulse rounded-xl bg-white/10" />
            ) : (
              <>
                <p className="font-display mt-1 text-3xl">
                  {displayStreak} {displayStreak === 1 ? "day" : "days"}
                </p>
                <p className="mt-1 text-[10px] text-white/40">At this store</p>
              </>
            )}
          </div>

          {/* Orders at this merchant */}
          <div className="rounded-2xl bg-white/8 p-3 backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-white/60">
              <Sparkles className="h-3 w-3 text-white/60" /> Orders
            </div>
            {walletLoading ? (
              <div className="mt-1 h-8 w-20 animate-pulse rounded-xl bg-white/10" />
            ) : (
              <>
                <p className="font-display mt-1 text-3xl">{walletView.order_count}</p>
                <p className="mt-1 text-[10px] text-white/40">at this store</p>
              </>
            )}
          </div>
        </div>
        {/* end grid */}

        <div className="relative mt-6 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-white/50">Member</p>
            <p className="mt-0.5 text-sm font-medium">{displayName}</p>
          </div>
          <p className="font-mono text-[10px] tracking-widest text-white/40">
            •••• {String(walletView.order_count).padStart(4, "0")}
          </p>
        </div>
      </div>
    </section>
  );
}
