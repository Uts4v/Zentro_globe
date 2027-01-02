import { Award, Flame } from "lucide-react";
import { TIER_CONFIG } from "@/features/loyalty-engine/components/LeaderboardPresentation";
import type { MembershipCard } from "@/shared/types/api.types";

export function MembershipProgress({ card }: { card: MembershipCard }) {
  const { membership, wallet } = card;
  const earned = wallet.lifetime_points ?? 0;
  const next = TIER_CONFIG.find((tier) => tier.min > earned);
  const joined =
    membership.joined_at &&
    new Date(membership.joined_at).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return (
    <section className="rounded-[22px] border border-border bg-card p-5 card-shadow xl:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fce8ce] text-[#975824] dark:bg-orange-300/15 dark:text-orange-200">
          <Award className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] leading-tight font-bold tracking-tight md:text-xl">
            {next ? `Progress to ${next.name}` : "Platinum reached"}
          </h2>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {card.merchant.name}
            {joined && ` · Member since ${joined}`}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
        <span className="font-bold capitalize">{wallet.tier || "Bronze"}</span>
        <span className="text-muted-foreground tabular-nums">
          <b className="text-foreground">{earned.toLocaleString()}</b>
          {next && ` / ${next.min.toLocaleString()}`} lifetime pts
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist">
        <div
          className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: next ? `${(earned / next.min) * 100}%` : "100%" }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {next
          ? `${(next.min - earned).toLocaleString()} more points to reach ${next.name}`
          : "You’ve reached the highest tier."}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Redeemed</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums">
            {(wallet.redeemed_points ?? 0).toLocaleString()}{" "}
            <span className="text-sm font-medium">pts</span>
          </dd>
        </div>
        <div className="border-l border-border pl-5">
          <dt className="text-xs font-medium text-muted-foreground">Current streak</dt>
          <dd className="mt-1 flex items-center gap-1 text-lg font-bold tabular-nums">
            <Flame className="size-4 text-orange-500" aria-hidden="true" />
            {wallet.streak_days ?? 0}{" "}
            <span className="text-sm font-medium">{wallet.streak_days === 1 ? "day" : "days"}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
