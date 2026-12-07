import type { UseInfiniteQueryResult, InfiniteData } from "@tanstack/react-query";
import { Loader2, SearchX, Ticket, WifiOff } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { type PublicOffer } from "@/features/offers/api/offers";
import { OfferCard } from "./OfferCard";
import { OfferCardSkeleton, OfferEmptyState } from "./OfferStates";
import { btnPrimary, btnSecondary } from "../lib/ui";
import { type Place } from "./OffersPresentation";

type OfferResultsProps = {
  list: UseInfiniteQueryResult<
    InfiniteData<{ count: number; results: PublicOffer[] }, unknown>,
    Error
  >;
  total: number;
  place: Place;
  offers: PublicOffer[];
  filtered: boolean;
  resetFilters: () => void;
  pendingId: number | null;
  onGet: (offer: PublicOffer) => Promise<void>;
};

export function OfferResults({
  list,
  total,
  place,
  offers,
  filtered,
  resetFilters,
  pendingId,
  onGet,
}: OfferResultsProps) {
  return (
    <section className="mt-6 px-5 pb-10 sm:px-6 lg:mt-8 lg:px-8" aria-label="Offers">
      <p className="sr-only" aria-live="polite">
        {list.isSuccess ? `${total} offers` : ""}
      </p>
      {list.isSuccess && total > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          {total} {total === 1 ? "offer" : "offers"}
          {place.kind === "near" ? " near you" : ""}
        </p>
      )}

      {list.isLoading && (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-5 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <OfferCardSkeleton key={i} />
          ))}
        </div>
      )}

      {list.isError && (
        <OfferEmptyState
          icon={WifiOff}
          title="We couldn't load offers."
          body="Check your connection and try again."
          action={
            <button type="button" onClick={() => list.refetch()} className={btnPrimary}>
              Try again
            </button>
          }
        />
      )}

      {list.isSuccess && offers.length === 0 && (
        <OfferEmptyState
          icon={filtered ? SearchX : Ticket}
          title={filtered ? "No offers found." : "No offers yet."}
          body={
            filtered
              ? "Try changing your filters or location."
              : "New deals from places near you will show up here."
          }
          action={
            filtered ? (
              <button type="button" onClick={resetFilters} className={btnSecondary}>
                Reset filters
              </button>
            ) : undefined
          }
        />
      )}

      {offers.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-5 xl:grid-cols-3">
          {offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              busy={pendingId === offer.id}
              onGet={() => onGet(offer)}
            />
          ))}
        </div>
      )}

      {list.hasNextPage && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => list.fetchNextPage()}
            disabled={list.isFetchingNextPage}
            className={cn(btnSecondary, "w-full sm:w-auto sm:min-w-56")}
          >
            {list.isFetchingNextPage && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {list.isFetchingNextPage ? "Loading…" : "Show more offers"}
          </button>
        </div>
      )}
    </section>
  );
}
