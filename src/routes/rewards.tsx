import { Link, createFileRoute } from "@tanstack/react-router";
import { rewardApi, customerApi, type Reward } from "@/lib/api";
import { useStore } from "@/lib/store";
import { MobileShell, TopBar } from "@/components/MobileShell";
import {
  RewardRedemptionModal,
  type RewardRedemptionDetails,
} from "@/components/RewardRedemptionModal";
import { Gift } from "lucide-react";
import { requireAuth } from "@/lib/auth-guard";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/rewards")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Rewards · Zentro" }] }),
  component: Rewards,
});

function Rewards() {
  const { selectedMerchantId } = useStore();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [points, setPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [redemption, setRedemption] = useState<RewardRedemptionDetails | null>(null);

  useEffect(() => {
    if (!selectedMerchantId) {
      setRewards([]);
      setPoints(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      rewardApi
        .list(selectedMerchantId)
        .then(setRewards)
        .catch(() => setRewards([])),
      customerApi
        .getWallet(selectedMerchantId)
        .then((w) => setPoints(w?.points_balance ?? 0))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [selectedMerchantId]);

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
          <section aria-labelledby="reward-list-title">
            <h2 id="reward-list-title" className="mb-3 font-editorial text-3xl">
              Available rewards
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {rewards.map((r) => {
                const affordable = points >= r.points_cost;
                const isRedeeming = redeeming === r.id;
                const justRedeemed = successId === r.id;
                return (
                  <article
                    key={r.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex min-w-0 flex-[1_1_10rem] items-start gap-3">
                      <div
                        className="grid size-[42px] shrink-0 place-items-center rounded-lg bg-muted text-xl text-primary"
                        aria-hidden="true"
                      >
                        {r.emoji || <Gift className="size-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="wrap-break-word text-sm font-bold text-foreground">
                          {r.name}
                        </h3>
                        {r.description && (
                          <p className="wrap-break-word text-xs text-muted-foreground">
                            {r.description}
                          </p>
                        )}
                        {r.linked_menu_item_name && (
                          <p className="wrap-break-word text-xs font-medium text-muted-foreground">
                            {r.linked_menu_item_name}
                          </p>
                        )}
                        <span className="mt-1 inline-block text-xs font-bold tabular-nums text-primary">
                          {r.points_cost.toLocaleString()} pts
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable || redeeming !== null}
                      onClick={() => handleRedeem(r.id)}
                      className={`min-h-[44px] shrink-0 rounded-lg px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed ${
                        justRedeemed
                          ? "bg-accent text-accent-foreground"
                          : affordable
                            ? "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                            : "bg-muted text-muted-foreground cursor-not-allowed"
                      }`}
                    >
                      {isRedeeming
                        ? "Redeeming…"
                        : justRedeemed
                          ? "Redeemed"
                          : affordable
                            ? "Redeem"
                            : "Not enough points"}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {redemption && (
        <RewardRedemptionModal redemption={redemption} onClose={() => setRedemption(null)} />
      )}
    </MobileShell>
  );
}
