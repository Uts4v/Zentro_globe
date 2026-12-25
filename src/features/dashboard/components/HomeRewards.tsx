import { Link } from "@tanstack/react-router";
import { type Reward } from "@/shared/types/api.types";

type HomeRewardsProps = {
  rewards: Reward[];
  handleRedeemReward: (reward: Reward) => Promise<void>;
  redeemingRewardId: string | null;
  points: number;
};

export function HomeRewards({
  rewards,
  handleRedeemReward,
  redeemingRewardId,
  points,
}: HomeRewardsProps) {
  return (
    <section className="px-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
          Available Rewards
        </h2>
        <Link
          to="/rewards"
          className="shrink-0 text-[11px] font-extrabold text-primary hover:underline"
        >
          Explore all
        </Link>
      </div>
      <div className="space-y-3">
        {rewards.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between gap-2 rounded-[26px] border border-border bg-card p-4 shadow-card"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span
                aria-hidden="true"
                className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mist text-2xl"
              >
                <span className="grayscale brightness-0">{r.emoji || "🎁"}</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="wrap-break-word text-[14px] font-extrabold text-foreground">
                  {r.name}
                </p>
                {r.description && (
                  <p className="mt-0.5 wrap-break-word text-[11px] font-medium text-muted-foreground">
                    {r.description}
                  </p>
                )}
                <span className="mt-1 inline-block text-[11px] font-extrabold text-primary">
                  {r.points_cost} pts
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleRedeemReward(r)}
              disabled={redeemingRewardId === r.id || points < r.points_cost}
              className={`min-h-[36px] shrink-0 rounded-full px-4 text-[11px] font-extrabold transition-all active:scale-95 ${
                points >= r.points_cost
                  ? "bg-primary text-primary-foreground shadow-md hover:opacity-90"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              {redeemingRewardId === r.id
                ? "Redeeming…"
                : points >= r.points_cost
                  ? "Redeem"
                  : "Locked"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
