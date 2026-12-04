import { Coffee } from "lucide-react";
import type { MembershipCardDesign } from "@/shared/types/api.types";
import type { MerchantThemePreset } from "@/shared/lib/merchant-theme-presets";

interface LoyaltyCardProps {
  merchantName: string;
  merchantLogo?: string | null;
  merchantCategory?: string | null;
  merchantLocation?: string | null;
  tier: string;
  points: number;
  streak: number;
  ordersCount: number;
  rewardsCount: number;
  progressPercent: number;
  pointsToNextTier: number;
  theme?: MerchantThemePreset | null;
  themeColor?: string;
  cardDesign?: MembershipCardDesign | null;
  joined: boolean;
  onJoin: () => void;
  joining: boolean;
}

const nextTiers: Record<string, string> = { bronze: "Silver", silver: "Gold", gold: "Platinum" };

export function MainPageLoyaltyCardSkeleton() {
  return (
    <div role="status" className="min-h-[224px] rounded-[24px] border border-border bg-card p-5">
      <span className="sr-only">Loading membership</span>
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="h-10 w-2/3 rounded-xl bg-muted" />
        <div className="h-12 w-1/3 rounded-xl bg-muted" />
        <div className="h-8 rounded-xl bg-muted" />
      </div>
    </div>
  );
}

export function MainPageLoyaltyCard({
  merchantName,
  merchantLogo,
  merchantCategory,
  merchantLocation,
  tier,
  points,
  streak,
  ordersCount,
  rewardsCount,
  progressPercent,
  pointsToNextTier,
  theme,
  themeColor,
  cardDesign,
  joined,
  onJoin,
  joining,
}: LoyaltyCardProps) {
  const primary =
    cardDesign?.primary_color || theme?.primary || themeColor || "var(--brand-primary)";
  const nextTier = nextTiers[tier];
  const progress = Math.min(100, Math.max(0, progressPercent));

  return (
    <section
      aria-label="Café membership"
      className="overflow-hidden rounded-[24px] border border-border bg-card shadow-card"
    >
      <div
        className="relative isolate overflow-hidden bg-[#0f3d3a] px-5 py-5 text-[#fff9f0]"
        style={{ backgroundColor: `color-mix(in srgb, ${primary} 25%, #102826)` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-24 -z-10 h-64 w-64 rounded-full border border-white/10 ring-12 ring-white/5"
        />
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/10">
            {merchantLogo ? (
              <img src={merchantLogo} alt="" className="h-full w-full object-cover" />
            ) : (
              <Coffee className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="wrap-break-word text-[11px] font-bold uppercase tracking-[0.13em] text-[#f3d98b]">
              {cardDesign?.card_title || "Café membership"}
            </p>
            <h2 className="mt-0.5 wrap-break-word font-editorial text-[31px] leading-none">
              {merchantName}
            </h2>
            {(merchantLocation || merchantCategory) && (
              <p className="mt-1 wrap-break-word text-xs text-white/80">
                {merchantLocation || merchantCategory}
              </p>
            )}
          </div>
        </div>

        {joined ? (
          <>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
              <div>
                <p className="text-[12px] font-medium text-white/80">
                  {cardDesign?.points_label || "Points balance"}
                </p>
                <p className="mt-0.5 break-all text-[40px] font-semibold leading-none tracking-tight tabular-nums">
                  {points.toLocaleString()}
                </p>
              </div>
              <p className="rounded-full border border-[#f3d98b]/40 px-2.5 py-1 text-[12px] font-semibold capitalize text-[#f3d98b]">
                {tier} member
              </p>
            </div>
            {nextTier && pointsToNextTier > 0 && (
              <div className="mt-4">
                <div
                  role="progressbar"
                  aria-label={`Progress toward ${nextTier}`}
                  aria-valuenow={Math.round(progress)}
                  className="h-1 overflow-hidden rounded-full bg-white/20"
                >
                  <div
                    className="h-full rounded-full bg-[#f3d98b]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[12px] text-white/80">
                  {pointsToNextTier.toLocaleString()} points to {nextTier}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="mt-5">
            <p className="text-sm text-white/85">Earn points and unlock rewards when you visit.</p>
            <button
              type="button"
              onClick={onJoin}
              disabled={joining}
              className="mt-3 min-h-[44px] rounded-lg bg-[#f3d98b] px-4 text-sm font-bold text-[#102826] hover:bg-[#ffe6a3] disabled:opacity-60"
            >
              {joining ? "Joining…" : "Join & start earning"}
            </button>
          </div>
        )}
      </div>

      {joined && (
        <dl className="grid grid-cols-3 divide-x divide-border px-1 py-3 text-center">
          {[
            ["Day streak", streak],
            ["Punch rewards", rewardsCount],
            ["Orders", ordersCount],
          ].map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse gap-0.5 px-1">
              <dt className="text-[12px] text-muted-foreground">{label}</dt>
              <dd className="break-all text-[17px] font-bold tabular-nums">
                {value.toLocaleString()}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
