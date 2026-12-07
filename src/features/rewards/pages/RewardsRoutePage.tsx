import { useRewards } from "../hooks/useRewards";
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
    <MobileShell>
      <TopBar />
      <main>
        <header className="px-5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Redeem</p>
          <h1 className="font-display mt-1 text-4xl text-foreground">Rewards</h1>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-ember-soft px-4 py-2">
            <span className="text-xs text-foreground">Balance</span>
            <span className="font-display text-lg text-ember">{points} pts</span>
          </div>
        </header>

        <div className="mt-6 space-y-3 px-5 pb-8">
          {loading ? (
            <p role="status" className="text-center text-sm text-muted-foreground">
              Loading rewards…
            </p>
          ) : (
            <>
              {!selectedMerchantId && (
                <p className="text-center text-sm text-muted-foreground">
                  Scan a store QR code or open a merchant link to see rewards.
                </p>
              )}
              {rewards.length === 0 ? (
                <div className="glass rounded-3xl py-16 text-center">
                  <p aria-hidden="true" className="text-4xl">
                    🎁
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">No rewards available yet.</p>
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
            </>
          )}
        </div>
      </main>

      {redemption && (
        <RewardRedemptionModal redemption={redemption} onClose={() => setRedemption(null)} />
      )}
    </MobileShell>
  );
}
