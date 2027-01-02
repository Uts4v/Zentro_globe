import type { Reward } from "@/shared/types/api.types";
import { Lock } from "lucide-react";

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
    <section aria-label="Available rewards" className="space-y-3">
      {rewards.map((r) => {
        const affordable = points >= r.points_cost;
        const isRedeeming = redeeming === r.id;
        const justRedeemed = successId === r.id;
        return (
          <article
            key={r.id}
            className={`flex items-center justify-between rounded-[26px] border border-border bg-card p-4 transition-all ${!affordable ? "opacity-70" : ""}`}
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5 pr-3">
              <div
                className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-mist text-2xl"
                aria-hidden="true"
              >
                <span className="brightness-0 grayscale">{r.emoji || "🎁"}</span>
                {!affordable && (
                  <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-ink-contrast/80 text-primary-foreground">
                    <Lock className="size-2.5" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[14px] font-extrabold text-foreground">{r.name}</h2>
                {r.description && (
                  <p className="truncate text-[11px] font-medium text-muted-foreground">
                    {r.description}
                  </p>
                )}
                {r.linked_menu_item_name && (
                  <p className="truncate text-[11px] font-medium text-ember">
                    {r.linked_menu_item_name}
                  </p>
                )}
                <span className="mt-1 inline-block font-display text-base text-primary">
                  {r.points_cost} pts
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={!affordable || redeeming !== null}
              onClick={() => handleRedeem(r.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-extrabold transition-all active:scale-95 disabled:cursor-not-allowed ${
                justRedeemed
                  ? "bg-emerald-500 text-white"
                  : affordable
                    ? "bg-primary text-primary-foreground shadow-md hover:opacity-90 disabled:opacity-60"
                    : "bg-muted text-muted-foreground"
              }`}
              aria-label={isRedeeming ? "Redeeming" : justRedeemed ? "Redeemed" : undefined}
            >
              {isRedeeming ? "…" : justRedeemed ? "✓" : affordable ? "Redeem" : "Locked"}
            </button>
          </article>
        );
      })}
    </section>
  );
}
