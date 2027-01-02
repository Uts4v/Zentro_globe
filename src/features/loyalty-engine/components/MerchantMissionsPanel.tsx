import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { type Mission } from "@/shared/types/api.types";
import { ErrorBanner, EmptyState, Toggle, IconBtn, Chip } from "@/shared/components/LoyaltyShared";
import {
  formatMissionTarget,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { useAuth } from "@/shared/lib/auth";
import type { Dispatch, SetStateAction } from "react";

type MerchantMissionsPanelProps = {
  setMissionModal: Dispatch<SetStateAction<Mission | "new" | null>>;
  missionsError: string;
  missionsLoading: boolean;
  missions: Mission[];
  deleteMission: (id: string) => Promise<void>;
  toggleMission: (m: Mission) => Promise<void>;
};

export function MerchantMissionsPanel({
  setMissionModal,
  missionsError,
  missionsLoading,
  missions,
  deleteMission,
  toggleMission,
}: MerchantMissionsPanelProps) {
  const { merchantProfile } = useAuth();
  const currencySymbol = merchantProfile?.currency_symbol || "Rs";

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl text-foreground">Missions</h2>
          <p className="text-xs text-muted-foreground">
            Challenges customers can complete for points.
          </p>
        </div>
        <button
          onClick={() => setMissionModal("new")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink-contrast px-4 text-xs font-medium text-primary-foreground"
        >
          <Plus className="h-3.5 w-3.5" /> New
        </button>
      </div>
      {missionsError && <ErrorBanner message={missionsError} />}
      {missionsLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : missions.length === 0 ? (
        <EmptyState
          icon="🎯"
          title="No missions yet"
          sub="Create your first mission to engage customers."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {missions.map((m) => (
            <div
              key={m.id}
              className={`glass rounded-3xl p-5 transition-opacity ${m.is_active ? "" : "opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="shrink-0 rounded-full bg-ember-soft px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ember">
                      {getMissionTypeLabel(m.mission_type)}
                    </span>
                    <p className="truncate font-medium text-foreground">{m.title}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
                  {m.linked_menu_item_name && (
                    <p className="mt-0.5 text-xs font-medium text-ember">
                      Linked: {m.linked_menu_item_name}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <IconBtn onClick={() => setMissionModal(m)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn onClick={() => deleteMission(m.id)} danger>
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconBtn>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Chip
                    label="Target"
                    value={formatMissionTarget({ ...m, currency_symbol: currencySymbol })}
                  />
                  <Chip label="Reward" value={`${m.reward_points} pts`} />
                </div>
                <Toggle active={m.is_active} onToggle={() => toggleMission(m)} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
