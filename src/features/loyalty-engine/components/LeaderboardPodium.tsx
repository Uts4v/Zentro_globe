import type { useLeaderboard } from "../hooks/useLeaderboard";

type LeaderboardPodiumProps = {
  leaders: ReturnType<typeof useLeaderboard>["leaders"];
};

export function LeaderboardPodium({ leaders }: LeaderboardPodiumProps) {
  return (
    <section className="mt-6 px-5">
      <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Top 3</p>
      <div className="flex items-end gap-2">
        {[leaders[1], leaders[0], leaders[2]].map((entry, col) => (
          <div key={entry.customer_id} className="flex flex-1 flex-col items-center gap-2">
            <p className="text-xs font-medium text-foreground truncate max-w-full text-center">
              {entry.full_name ?? "Customer"}
            </p>
            <p className="text-xs text-muted-foreground">
              {entry.loyalty_points.toLocaleString()} pts
            </p>
            <div
              className={`flex w-full items-center justify-center rounded-t-2xl text-2xl ${
                col === 0
                  ? "h-16 bg-gray-200"
                  : col === 1
                    ? "h-24 bg-amber-100"
                    : "h-12 bg-orange-100"
              }`}
            >
              {col === 0 ? "🥈" : col === 1 ? "🥇" : "🥉"}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
