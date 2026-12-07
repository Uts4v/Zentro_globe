import { Star } from "lucide-react";
import { TIER_CONFIG } from "./LeaderboardPresentation";

type LeaderboardTierGuideProps = {
  points: number;
  tier: { name: string; min: number; color: string; dot: string };
};

export function LeaderboardTierGuide({ points, tier }: LeaderboardTierGuideProps) {
  return (
    <section className="px-5 pb-8">
      <div className="glass rounded-3xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Star className="h-4 w-4 text-ember" />
          <p className="text-sm font-medium text-foreground">Tier milestones</p>
        </div>
        <div className="space-y-3">
          {TIER_CONFIG.map((t) => {
            const reached = points >= t.min;
            const isCurrent = tier.name === t.name;
            return (
              <div key={t.name} className="flex items-center gap-3">
                <div className={`h-3 w-3 rounded-full ${t.dot} ${!reached ? "opacity-30" : ""}`} />
                <span
                  className={`text-sm ${reached ? "font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  {t.name}
                  {isCurrent && (
                    <span className="ml-2 rounded-full bg-ember-soft px-2 py-0.5 text-[10px] text-ember">
                      Current
                    </span>
                  )}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {t.min.toLocaleString()}+ pts
                </span>
                {reached && <span className="text-xs text-ember">✓</span>}
              </div>
            );
          })}
          {(() => {
            const next = TIER_CONFIG.find((t) => t.min > points);
            if (!next) return null;
            return (
              <p className="mt-2 text-xs text-muted-foreground">
                {(next.min - points).toLocaleString()} more pts to reach {next.name}
              </p>
            );
          })()}
        </div>
      </div>
    </section>
  );
}
