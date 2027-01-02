import { Check } from "lucide-react";
import { STEPS } from "./OrderPresentation";

type OrderProgressTimelineProps = {
  currentIdx: number;
  isCompleted: boolean;
};

export function OrderProgressTimeline({ currentIdx, isCompleted }: OrderProgressTimelineProps) {
  return (
    <div className="mt-6 px-5">
      <div className="glass-strong rounded-3xl p-5">
        <ol className="space-y-4">
          {STEPS.map((s, i) => {
            const done = i <= currentIdx;
            const active = i === currentIdx && !isCompleted;
            return (
              <li key={s.key} className="flex items-center gap-4">
                <div
                  className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg transition-all duration-500 ${
                    done
                      ? "bg-ink-contrast text-primary-foreground"
                      : "bg-mist text-muted-foreground"
                  } ${active ? "ring-4 ring-ember/30 scale-110" : ""}`}
                >
                  {done && !active ? <Check className="h-4 w-4" /> : s.emoji}
                  {/* Pulse dot for active step */}
                  {active && (
                    <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-ember">
                      <span className="absolute inset-0 animate-ping rounded-full bg-ember opacity-75" />
                    </span>
                  )}
                </div>
                <div className="flex-1">
                  <p
                    className={`text-sm font-medium transition-colors ${
                      done ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {s.label}
                  </p>
                  {active && <p className="mt-0.5 text-xs text-ember">In progress…</p>}
                </div>
                {done && !active && <span className="text-[10px] text-muted-foreground">Done</span>}
              </li>
            );
          })}
        </ol>

        <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <p className="text-[11px] text-muted-foreground">
            Updates every few seconds automatically
          </p>
        </div>
      </div>
    </div>
  );
}
