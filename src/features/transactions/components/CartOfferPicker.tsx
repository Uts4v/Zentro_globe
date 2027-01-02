import { Ticket } from "lucide-react";
import type { OfferClaim } from "@/features/offers/api/offers";
import type { OrderPreview } from "@/shared/types/api.types";

type RewardChoice = {
  menu_item_id: number;
  selections?: Array<{ group_id: number; option_id: number }>;
};

type CartOfferPickerProps = {
  setClaimId: (claimId: number | null) => void;
  setRewardChoice: (choice: RewardChoice | null) => void;
  claimId: number | null;
  claims: OfferClaim[];
  preview: OrderPreview | null;
  rewardChoice: RewardChoice | null;
};

const offerOption =
  "max-w-full wrap-break-word rounded-full bg-mist px-3.5 py-1.5 text-xs font-bold text-foreground aria-pressed:bg-ink-contrast aria-pressed:text-primary-foreground";

export function CartOfferPicker({
  setClaimId,
  setRewardChoice,
  claimId,
  claims,
  preview,
  rewardChoice,
}: CartOfferPickerProps) {
  return (
    <div className="mt-6 px-5">
      <section aria-labelledby="bag-offers" className="glass-strong rounded-2xl p-4">
        <h2
          id="bag-offers"
          className="mb-3 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
        >
          <Ticket className="size-3.5" aria-hidden="true" /> Offer
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an offer">
          <button
            type="button"
            onClick={() => {
              setClaimId(null);
              setRewardChoice(null);
            }}
            aria-pressed={claimId === null}
            className={offerOption}
          >
            No offer
          </button>
          {claims.map((claim) => (
            <button
              key={claim.id}
              type="button"
              onClick={() => {
                setClaimId(claim.id);
                setRewardChoice(null);
              }}
              aria-pressed={claimId === claim.id}
              className={offerOption}
            >
              {claim.offer.summary}
            </button>
          ))}
        </div>
        {claimId && preview?.offer && !preview.offer.eligible && (
          <div className="mt-3">
            <p role="status" className="text-xs text-ember">
              {preview.offer.error}
            </p>
            {!!preview.offer.reward_options?.length && (
              <div className="mt-2 flex flex-wrap gap-2">
                {preview.offer.reward_options.map((option) => (
                  <button
                    type="button"
                    key={`${option.menu_item_id}-${option.selections.map((selection) => selection.option_id).join(".")}`}
                    onClick={() =>
                      setRewardChoice({
                        menu_item_id: option.menu_item_id,
                        selections: option.selections,
                      })
                    }
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
                  >
                    {option.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {claimId && preview?.offer?.eligible && (
          <p role="status" className="mt-3 text-xs font-semibold text-emerald-700">
            Offer applied{rewardChoice ? " with your free item" : ""}.
          </p>
        )}
      </section>
    </div>
  );
}
