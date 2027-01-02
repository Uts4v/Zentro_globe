import { Link } from "@tanstack/react-router";
import {
  formatMissionGoal,
  formatMissionProgress,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { type MissionView } from "@/shared/types/api.types";

type HomeMissionsProps = {
  missions: MissionView[];
};

export function HomeMissions({ missions }: HomeMissionsProps) {
  return (
    <section className="px-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
          Active Missions
        </h2>
        <Link to="/missions" className="text-[11px] font-extrabold text-primary hover:underline">
          View all
        </Link>
      </div>
      <div className="space-y-3">
        {missions.map((m) => {
          const pct = Math.min((m.current_count / m.target_count) * 100, 100);
          return (
            <div
              key={m.id}
              className="flex items-center gap-3.5 rounded-[26px] bg-card p-4 transition-all"
              style={{
                boxShadow: "var(--shadow-card)",
                border: "1px solid var(--border)",
              }}
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mist text-2xl">
                <span style={{ filter: "grayscale(1) brightness(0)" }}>{m.icon || "🎯"}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-extrabold text-foreground">{m.title}</p>
                  {m.is_completed ? (
                    <span className="shrink-0 rounded-full bg-olive px-2.5 py-0.5 text-[10px] font-extrabold text-[#fff9f0]">
                      Done ✓
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
                      +{m.reward_points} pts
                    </span>
                  )}
                </div>
                {m.description && (
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                    {m.description}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-muted-foreground">
                    {getMissionTypeLabel(m.mission_type)}
                  </span>
                  <span className="text-[11px] font-semibold text-foreground/80">
                    {formatMissionGoal(m)}
                  </span>
                </div>
                {m.linked_menu_item_name && (
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-ember">
                    Buy {m.linked_menu_item_name} {m.target_count}x
                  </p>
                )}
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        background: m.is_completed
                          ? "var(--success)"
                          : "linear-gradient(90deg, var(--primary) 0%, var(--primary) 100%)",
                      }}
                    />
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold text-muted-foreground">
                    {formatMissionProgress(m)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
