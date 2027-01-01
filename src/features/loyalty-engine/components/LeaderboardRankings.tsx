import type { useLeaderboard } from "../hooks/useLeaderboard";
import { Flame } from "lucide-react";
import { RankBadge } from "./LeaderboardRankBadge";
import { getTier } from "./LeaderboardPresentation";

type LeaderboardRankingsProps = {
  leaders: ReturnType<typeof useLeaderboard>["leaders"];
  profile: { id: string; full_name: string | null };
};

export function LeaderboardRankings({ leaders, profile }: LeaderboardRankingsProps) {
  return (
    <section className="mt-4 px-5 pb-8">
      <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        Top {leaders.length}
      </p>
      <div className="space-y-2">
        {leaders.map((entry) => {
          const isMe = String(entry.customer_id) === String(profile.id);
          const eTier = getTier(entry.loyalty_points);
          return (
            <div
              key={entry.customer_id}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${isMe ? "bg-ink-contrast text-primary-foreground shadow-ember" : "glass"}`}
            >
              <RankBadge rank={entry.rank} />
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-medium ${isMe ? "text-white" : "text-foreground"}`}
                >
                  {entry.full_name ?? "Customer"}
                  {isMe && <span className="ml-2 text-[10px] text-white/75">· You</span>}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className={`text-[10px] ${isMe ? "text-white/75" : "text-muted-foreground"}`}
                  >
                    {eTier.name}
                  </span>
                  {entry.streak_days > 0 && (
                    <span
                      className={`flex items-center gap-0.5 text-[10px] ${isMe ? "text-white/75" : "text-muted-foreground"}`}
                    >
                      <Flame className="h-2.5 w-2.5 text-ember" />
                      {entry.streak_days}d
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <p className={`font-display text-lg ${isMe ? "text-white" : "text-foreground"}`}>
                  {entry.loyalty_points.toLocaleString()}
                </p>
                <p className={`text-[10px] ${isMe ? "text-white/75" : "text-muted-foreground"}`}>
                  pts
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
