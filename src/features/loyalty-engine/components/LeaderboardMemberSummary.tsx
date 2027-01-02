import { Flame, Trophy } from "lucide-react";

type LeaderboardMemberSummaryProps = {
  myRank: number | null;
  profile: { id: string; full_name: string | null };
  tier: { name: string; min: number; color: string; dot: string };
  points: number;
  wallet: {
    points_balance: number;
    tier_level: string;
    streak_days: number;
    order_count: number;
  } | null;
};

export function LeaderboardMemberSummary({
  myRank,
  profile,
  tier,
  points,
  wallet,
}: LeaderboardMemberSummaryProps) {
  return (
    <section className="mt-6 px-5">
      <div className="relative overflow-hidden rounded-3xl bg-ink-contrast p-6 text-primary-foreground shadow-ember">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full gradient-ember opacity-30 blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-ember" />
              <p className="text-[11px] uppercase tracking-widest text-white/75">Your Rank</p>
            </div>
            <p className="font-display mt-1 text-6xl leading-none">#{myRank ?? "—"}</p>
            <p className="mt-1 text-sm text-white/80">
              {profile.full_name ?? "You"} · {tier.name}
            </p>
          </div>
          <div className="glass-strong rounded-2xl px-4 py-3 text-center">
            <p className="font-display text-3xl text-foreground">{points.toLocaleString()}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">pts</p>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-3">
          {[
            { label: "Points", val: points.toLocaleString() },
            { label: "Orders", val: wallet?.order_count ?? 0 },
            {
              label: "Streak",
              val: wallet?.streak_days ?? 0,
              icon: <Flame className="h-4 w-4 text-ember" />,
            },
          ].map(({ label, val, icon }) => (
            <div key={label} className="rounded-2xl bg-white/10 p-3 text-center">
              <div className="flex items-center justify-center gap-1">
                {icon}
                <p className="font-display text-2xl">{val}</p>
              </div>
              <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/75">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
