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
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-editorial text-[27px] leading-none text-foreground">
          Available rewards
        </h2>
        <Link
          to="/rewards"
          className="inline-flex min-h-[44px] shrink-0 items-center text-[12px] font-semibold text-primary hover:underline"
        >
          Explore all
        </Link>
      </div>
      <div className="divide-y divide-border rounded-2xl border border-border bg-card">
        {rewards.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 p-3 sm:p-4">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-lg"
              >
                {r.emoji || "🎁"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="wrap-break-word text-[14px] font-bold text-foreground">{r.name}</p>
                {r.description && (
                  <p className="mt-0.5 wrap-break-word text-[12px] text-muted-foreground">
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
              className={`min-h-[44px] shrink-0 rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                points >= r.points_cost
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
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
