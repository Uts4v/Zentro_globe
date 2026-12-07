import { type MembershipCardDesign } from "@/shared/types/api.types";
import { type MerchantThemePreset } from "@/shared/lib/merchant-theme-presets";
import {
  MainPageLoyaltyCard,
  MainPageLoyaltyCardSkeleton,
} from "@/features/cards/components/MainPageLoyaltyCard";

type CafeMembershipSummaryProps = {
  loading: boolean;
  merchantSlug: string | null;
  merchantName: string;
  merchantLogo: string | null;
  merchantCategory: string | null;
  merchantLocation: string | null;
  tier: string;
  points: number;
  streak: number;
  ordersCount: number;
  freeRewards: number;
  progressPercent: number;
  themePreset: MerchantThemePreset | null;
  merchantThemeColor: string;
  cardDesign: MembershipCardDesign | null;
  joined: boolean;
  handleJoin: () => Promise<void>;
  joining: boolean;
};

export function CafeMembershipSummary({
  loading,
  merchantSlug,
  merchantName,
  merchantLogo,
  merchantCategory,
  merchantLocation,
  tier,
  points,
  streak,
  ordersCount,
  freeRewards,
  progressPercent,
  themePreset,
  merchantThemeColor,
  cardDesign,
  joined,
  handleJoin,
  joining,
}: CafeMembershipSummaryProps) {
  return (
    <section className="mx-auto w-full max-w-[550px] px-2" aria-label="Membership summary">
      {loading ? (
        <MainPageLoyaltyCardSkeleton />
      ) : !merchantSlug ? (
        <section className="rounded-[24px] border border-border bg-card p-5">
          <h2 className="font-display text-[28px] font-bold leading-none text-foreground">
            Find your café
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose a café to see its membership, points, and rewards.
          </p>
        </section>
      ) : (
        <MainPageLoyaltyCard
          merchantName={merchantName || "Select a store"}
          merchantLogo={merchantLogo}
          merchantCategory={merchantCategory}
          merchantLocation={merchantLocation}
          tier={tier}
          points={points}
          streak={streak}
          ordersCount={ordersCount}
          rewardsCount={freeRewards}
          progressPercent={progressPercent}
          pointsToNextTier={(() => {
            const tierThresholds: Record<string, number> = {
              bronze: 500,
              silver: 1500,
              gold: 3000,
              platinum: 5000,
            };
            const next =
              tier === "bronze"
                ? "silver"
                : tier === "silver"
                  ? "gold"
                  : tier === "gold"
                    ? "platinum"
                    : "";
            return next ? Math.max(0, (tierThresholds[next] ?? 5000) - points) : 0;
          })()}
          theme={themePreset}
          themeColor={merchantThemeColor}
          cardDesign={cardDesign}
          joined={joined}
          onJoin={handleJoin}
          joining={joining}
        />
      )}
    </section>
  );
}
