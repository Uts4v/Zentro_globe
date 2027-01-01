import { Plus, Pencil, Trash2, Loader2, Gift } from "lucide-react";
import { type Reward } from "@/shared/types/api.types";
import { ErrorBanner, EmptyState, Toggle, IconBtn, Chip } from "@/shared/components/LoyaltyShared";
import { ConfirmRewardSection } from "./LoyaltyConfirmationPanels";
import type { Dispatch, SetStateAction } from "react";

type MerchantRewardsPanelProps = {
  setRewardModal: Dispatch<SetStateAction<Reward | "new" | null>>;
  rewardsError: string;
  rewardsLoading: boolean;
  rewards: Reward[];
  deleteReward: (id: string) => Promise<void>;
  toggleReward: (r: Reward) => Promise<void>;
};

export function MerchantRewardsPanel({
  setRewardModal,
  rewardsError,
  rewardsLoading,
  rewards,
  deleteReward,
  toggleReward,
}: MerchantRewardsPanelProps) {
  return (
    <section className="space-y-6">
      {/* Hand a customer the reward they paid points for */}
      <ConfirmRewardSection />

      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl text-foreground">Rewards</h2>
            <p className="text-xs text-muted-foreground">Items customers can redeem with points.</p>
          </div>
          <button
            onClick={() => setRewardModal("new")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink-contrast px-4 text-xs font-medium text-primary-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </div>
        {rewardsError && <ErrorBanner message={rewardsError} />}
        {rewardsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : rewards.length === 0 ? (
          <EmptyState
            icon="🎁"
            title="No rewards yet"
            sub="Add a reward so customers can redeem their points."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {rewards.map((r) => (
              <div
                key={r.id}
                className={`glass rounded-3xl p-5 transition-opacity ${r.is_active ? "" : "opacity-60"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-xl bg-mist text-2xl">
                      {r.emoji || <Gift className="h-5 w-5 text-ember" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{r.name}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{r.description}</p>
                      {r.linked_menu_item_name && (
                        <p className="mt-0.5 text-xs font-medium text-ember">
                          Linked: {r.linked_menu_item_name}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconBtn onClick={() => setRewardModal(r)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </IconBtn>
                    <IconBtn onClick={() => deleteReward(r.id)} danger>
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconBtn>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex gap-3">
                    <Chip label="Cost" value={`${r.points_cost} pts`} />
                    <Chip label="Stock" value={r.stock === -1 ? "Unlimited" : `${r.stock} left`} />
                  </div>
                  <Toggle active={r.is_active} onToggle={() => toggleReward(r)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
