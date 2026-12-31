import {
  formatMissionGoal,
  formatMissionProgress,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { type MissionView } from "@/shared/types/api.types";

type LoyaltyMissionProgressProps = {
  missionsLoading: boolean;
  missions: MissionView[];
};

export function LoyaltyMissionProgress({ missionsLoading, missions }: LoyaltyMissionProgressProps) {
  return (
    <section className="mt-6 px-5">
      <h2 className="font-display mb-3 text-2xl text-foreground">Missions</h2>
      {missionsLoading ? (
        <div className="glass rounded-3xl p-6 text-center">
          <p className="text-sm text-muted-foreground">Loading missions…</p>
        </div>
      ) : missions.length > 0 ? (
        <div className="space-y-3">
          {missions.map((m) => {
            const pct = Math.min((m.current_count / m.target_count) * 100, 100);
            const done = m.is_completed || m.current_count >= m.target_count;
            return (
              <div key={m.id} className="glass-strong rounded-3xl p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ember-soft text-2xl">
                    {m.icon || "🎯"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{m.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="shrink-0 rounded-full bg-ember-soft px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ember">
                        {getMissionTypeLabel(m.mission_type)}
                      </span>
                      <span className="text-[11px] font-semibold text-foreground/80">
                        {formatMissionGoal(m)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
                    {m.linked_menu_item_name && (
                      <p className="mt-1 text-xs font-medium text-ember">
                        Buy {m.linked_menu_item_name} {m.target_count}x
                      </p>
                    )}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Progress
                      </span>
                      <span className="font-display whitespace-nowrap text-xs text-ember">
                        {formatMissionProgress(m)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist">
                      <div
                        className={`h-full rounded-full transition-all ${done ? "bg-ink" : "gradient-ember"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        Reward · <span className="text-foreground">+{m.reward_points} pts</span>
                      </p>
                      {done && (
                        <span className="rounded-full bg-slate-900 dark:bg-white px-2.5 py-1 text-[10px] uppercase tracking-widest text-white dark:text-slate-900">
                          Completed ✓
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass rounded-3xl p-6 text-center">
          <p className="text-4xl">🎯</p>
          <p className="mt-3 text-sm font-medium text-foreground">No missions yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your merchant hasn't created any missions yet.
          </p>
        </div>
      )}
    </section>
  );
}
