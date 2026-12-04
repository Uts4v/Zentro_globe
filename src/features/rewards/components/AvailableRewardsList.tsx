import type { Reward } from "@/shared/types/api.types";
import { Gift } from "lucide-react";

type AvailableRewardsListProps = {
  rewards: Reward[];
  points: number;
  redeeming: string | null;
  successId: string | null;
  handleRedeem: (rewardId: string) => Promise<void>;
};

export function AvailableRewardsList({
  rewards,
  points,
  redeeming,
  successId,
  handleRedeem,
}: AvailableRewardsListProps) {
  return (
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
                  <h3 className="wrap-break-word text-sm font-bold text-foreground">{r.name}</h3>
                  {r.description && (
                    <p className="wrap-break-word text-xs text-muted-foreground">{r.description}</p>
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
  );
}
