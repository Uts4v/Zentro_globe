import { useRewards } from "../hooks/useRewards";
import { Link } from "@tanstack/react-router";
import { rewardApi } from "@/features/rewards/api/rewards";
import { customerApi } from "@/features/customer-management/api/customer";
import { useStore } from "@/shared/lib/store";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import {
  RewardRedemptionModal,
  type RewardRedemptionDetails,
} from "@/features/rewards/components/RewardRedemptionModal";

import { useState } from "react";
import { AvailableRewardsList } from "../components/AvailableRewardsList";

export function RewardsRoutePage() {
  const { selectedMerchantId } = useStore();
  const { rewards, points, setPoints, loading } = useRewards(selectedMerchantId);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [redemption, setRedemption] = useState<RewardRedemptionDetails | null>(null);

  const handleRedeem = async (rewardId: string) => {
    setRedeeming(rewardId);
    try {
      const result = await rewardApi.redeem(rewardId);
      const reward = rewards.find((r) => r.id === rewardId);
      setRedemption({
        code: result.code,
        expiresAt: result.expires_at,
        rewardName: reward?.name || "Reward",
        rewardEmoji: reward?.emoji,
        pointsSpent: result.points_spent,
      });
      if (selectedMerchantId) {
        const wallet = await customerApi.getWallet(selectedMerchantId);
        setPoints(wallet?.points_balance ?? 0);
      }
      setSuccessId(rewardId);
      setTimeout(() => setSuccessId(null), 2000);
    } catch (error) {
      alert(
        error instanceof Error && error.message
          ? error.message
          : "Failed to redeem. Do you have enough points?",
      );
    } finally {
      setRedeeming(null);
    }
  };

  return (
    <MobileShell wide>
      <TopBar compact />
      <main className="mx-5 space-y-5 pb-8 pt-5 sm:mx-7 sm:pt-7 lg:mx-8">
        <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-gold/25 bg-primary px-5 py-5 text-primary-foreground sm:px-7 sm:py-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]">Café loyalty</p>
            <h1 className="mt-1 font-editorial text-[48px] leading-none sm:text-[62px]">Rewards</h1>
            <p className="mt-2 text-sm text-primary-foreground/85">
              Use your points for rewards at this café.
            </p>
          </div>
          {selectedMerchantId && !loading && (
            <div className="shrink-0 rounded-xl border border-primary-foreground/25 px-4 py-2">
              <p className="text-xs text-primary-foreground/85">Available points</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">{points.toLocaleString()}</p>
            </div>
          )}
        </header>

        {loading ? (
          <p
            role="status"
            className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
          >
            Loading rewards…
          </p>
        ) : !selectedMerchantId || rewards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-5">
            <h2 className="font-editorial text-3xl">
              {selectedMerchantId ? "No rewards available yet" : "Choose a café"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedMerchantId
                ? "Check back later for new ways to use your points."
                : "Pick a café to see what you can redeem."}
            </p>
            {!selectedMerchantId && (
              <Link
                to="/stores"
                className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground"
              >
                Browse cafés
              </Link>
            )}
          </div>
        ) : (
          <AvailableRewardsList
            rewards={rewards}
            points={points}
            redeeming={redeeming}
            successId={successId}
            handleRedeem={handleRedeem}
          />
        )}
      </main>

      {redemption && (
        <RewardRedemptionModal redemption={redemption} onClose={() => setRedemption(null)} />
      )}
    </MobileShell>
  );
}
