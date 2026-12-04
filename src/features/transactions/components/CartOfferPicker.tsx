import { Ticket } from "lucide-react";
import { type OfferClaim } from "@/features/offers/api/offers";
import type { OrderPreview } from "@/shared/types/api.types";
import type { Dispatch, SetStateAction } from "react";

const offerOption =
  "min-h-[44px] max-w-full break-words rounded-full border border-border bg-background px-3 py-1.5 text-sm font-bold text-foreground hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

type CartOfferPickerProps = {
  setClaimId: Dispatch<SetStateAction<number | null>>;
  setRewardChoice: Dispatch<
    SetStateAction<{
      menu_item_id: number;
      selections?: Array<{ group_id: number; option_id: number }>;
    } | null>
  >;
  claimId: number | null;
  claims: OfferClaim[];
  preview: OrderPreview | null;
  rewardChoice: {
    menu_item_id: number;
    selections?: Array<{ group_id: number; option_id: number }>;
  } | null;
};

export function CartOfferPicker({
  setClaimId,
  setRewardChoice,
  claimId,
  claims,
  preview,
  rewardChoice,
}: CartOfferPickerProps) {
  return (
    <section
      aria-labelledby="bag-offers"
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <h2
        id="bag-offers"
        className="mb-3 flex items-center gap-2 font-editorial text-[27px] leading-none"
      >
        <Ticket className="size-5 text-primary" aria-hidden="true" /> Saved offers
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
        {claims.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setClaimId(c.id);
              setRewardChoice(null);
            }}
            aria-pressed={claimId === c.id}
            className={offerOption}
          >
            {c.offer.summary}
          </button>
        ))}
      </div>
      {claimId && preview?.offer && !preview.offer.eligible && (
        <div className="mt-3">
          <p role="status" className="text-sm text-destructive">
            {preview.offer.error}
          </p>
          {(preview.offer.reward_options?.length ?? 0) > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {preview.offer.reward_options!.map((o) => (
                <button
                  type="button"
                  key={`${o.menu_item_id}-${o.selections.map((x) => x.option_id).join(".")}`}
                  onClick={() =>
                    setRewardChoice({
                      menu_item_id: o.menu_item_id,
                      selections: o.selections,
                    })
                  }
                  className={offerOption}
                >
                  {o.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {claimId && preview?.offer?.eligible && (
        <p role="status" className="mt-3 text-sm font-bold text-primary">
          Offer applied{rewardChoice ? " with your free item" : ""}.
        </p>
      )}
    </section>
  );
}
