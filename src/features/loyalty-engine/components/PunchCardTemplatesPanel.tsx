import { Plus, Pencil, Loader2 } from "lucide-react";
import { type MerchantPunchCard } from "@/shared/types/api.types";
import { ErrorBanner, EmptyState, Toggle, IconBtn, Chip } from "@/shared/components/LoyaltyShared";
import { PunchCardHistorySection } from "@/features/punch-cards/components/PunchCardHistorySection";
import { ConfirmPunchCardSection } from "./LoyaltyConfirmationPanels";
import type { Dispatch, SetStateAction } from "react";

type PunchCardTemplatesPanelProps = {
  setPunchCardModal: Dispatch<SetStateAction<"new" | MerchantPunchCard | null>>;
  punchCardsError: string;
  punchCardsLoading: boolean;
  punchCards: MerchantPunchCard[];
  togglePunchCard: (pc: MerchantPunchCard) => Promise<void>;
};

export function PunchCardTemplatesPanel({
  setPunchCardModal,
  punchCardsError,
  punchCardsLoading,
  punchCards,
  togglePunchCard,
}: PunchCardTemplatesPanelProps) {
  return (
    <section className="space-y-6">
      {/* Confirm punch card proof code — replaces old redeem section */}
      <ConfirmPunchCardSection />

      {/* Manage punch card templates */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl text-foreground">Card templates</h2>
            <p className="text-xs text-muted-foreground">
              Digital loyalty cards customers earn stamps on per order or streak.
            </p>
          </div>
          <button
            onClick={() => setPunchCardModal("new")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink-contrast px-4 text-xs font-medium text-primary-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </div>

        {punchCardsError && <ErrorBanner message={punchCardsError} />}

        {punchCardsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : punchCards.length === 0 ? (
          <EmptyState icon="🎟️" title="No punch cards yet" sub="Create your first card template." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {punchCards.map((pc) => (
              <div
                key={pc.id}
                className={`glass rounded-3xl p-5 transition-opacity ${pc.is_active ? "" : "opacity-60"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{pc.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{pc.reward_text}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconBtn onClick={() => setPunchCardModal(pc)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </IconBtn>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex gap-3">
                    <Chip
                      label="Mode"
                      value={pc.mode === "per_order" ? "Per Order" : "Per Streak"}
                    />
                    <Chip label="Stamps" value={String(pc.stamps_required)} />
                  </div>
                  <Toggle active={pc.is_active} onToggle={() => togglePunchCard(pc)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Punch card history — every customer's stamp journey */}
      <PunchCardHistorySection />
    </section>
  );
}
