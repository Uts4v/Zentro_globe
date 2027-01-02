import { memo, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight, Loader2, TicketPercent } from "lucide-react";
import { useJoinedMerchants } from "@/features/customer-management/hooks/useCustomerData";
import { offersApi, type OfferClaim, type PublicOffer } from "@/features/offers/api/offers";
import { OfferCard } from "@/features/offers/components/OfferCard";
import { MerchantMark } from "@/features/offers/components/OfferVisuals";
import { VoucherModal } from "@/features/offers/components/VoucherModal";
import { useClaimOffer } from "@/features/offers/hooks/useOffers";
import type { StoresSearch } from "@/router/routes/stores";
import { useAuth } from "@/shared/lib/auth";
import { cn } from "@/shared/lib/utils";
import { bucketCoord } from "../hooks/useNearbyCafes";
import type { MapSearchArea } from "../lib/geo";

const OFFER_SORTS = [
  ["recommended", "Recommended"],
  ["trending", "Trending"],
  ["latest", "Newest"],
  ["popular", "Popular"],
  ["discount", "Biggest discount"],
] as const;

export const DiscoverOffers = memo(function DiscoverOffers({
  search,
  area,
  locating,
  searchingMap,
  update,
}: {
  search: StoresSearch;
  area: MapSearchArea | null;
  locating: boolean;
  searchingMap: boolean;
  update: (patch: Partial<StoresSearch>) => void;
}) {
  const { user, loading } = useAuth();
  // Give a quick GPS fix or saved pin time to arrive, but still show general
  // offers if the user leaves the permission request unanswered.
  const [allowGeneral, setAllowGeneral] = useState(false);
  useEffect(() => {
    if (!locating) return;
    const id = window.setTimeout(() => setAllowGeneral(true), 1200);
    return () => window.clearTimeout(id);
  }, [locating]);
  const [openClaim, setOpenClaim] = useState<OfferClaim | null>(null);
  const { claim, pendingId } = useClaimOffer("/stores");
  const sort = search.offerSort ?? "recommended";
  const params = {
    lat: bucketCoord(area?.lat),
    lng: bucketCoord(area?.lng),
    radius_km: area?.radiusKm,
    category: search.category,
    merchant: search.merchant,
    q: search.q,
    sort,
    limit: 3,
  };

  const offers = useQuery({
    queryKey: ["offers", "discover", user?.id, params],
    enabled: !loading && (!locating || allowGeneral || searchingMap),
    queryFn: ({ signal }) => offersApi.list(params, signal),
    staleTime: 60_000,
    placeholderData: (previous, query) => (query?.queryKey[2] === user?.id ? previous : undefined),
  });
  const joined = useJoinedMerchants(user?.role === "customer");

  async function getOffer(offer: PublicOffer) {
    const result = await claim(offer);
    if (result) setOpenClaim(result.claim);
  }

  return (
    <>
      <section
        className="mt-8 space-y-4 border-t border-border pt-6"
        aria-labelledby="discover-offers"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="discover-offers"
            className="flex items-center gap-2 text-xl font-bold tracking-tight md:text-2xl"
          >
            {searchingMap ? "Offers in this area" : area ? "Nearby offers" : "Explore offers"}
            {offers.isFetching && (
              <Loader2 className="size-4 text-muted-foreground motion-safe:animate-spin" />
            )}
          </h2>
          <Link
            to="/offers"
            search={{}}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            All offers <ArrowRight className="size-4" />
          </Link>
        </div>
        <div
          role="group"
          aria-label="Sort offers"
          className="no-scrollbar flex gap-2 overflow-x-auto py-1 md:flex-wrap"
        >
          {OFFER_SORTS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => update({ offerSort: value === "recommended" ? undefined : value })}
              className="h-10 shrink-0 rounded-full border border-border bg-card px-4 text-[13px] font-semibold transition-colors hover:border-primary/50 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground"
            >
              {label}
            </button>
          ))}
        </div>
        {offers.isPending ? (
          <div
            role="status"
            aria-label="Loading offers"
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-56 rounded-[20px] bg-mist motion-safe:animate-pulse md:h-96"
              />
            ))}
          </div>
        ) : offers.isError && !offers.data ? (
          <div role="alert" className="rounded-[18px] border border-border bg-card p-5 text-sm">
            Couldn’t load offers.{" "}
            <button
              type="button"
              onClick={() => void offers.refetch()}
              className="font-bold underline"
            >
              Try again
            </button>
          </div>
        ) : offers.data?.results.length ? (
          <div aria-busy={offers.isFetching} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {offers.data.results.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={searchingMap ? { ...offer, distance_km: null } : offer}
                busy={pendingId === offer.id}
                onGet={() => void getOffer(offer)}
              />
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-3 rounded-[18px] border border-border bg-card p-5 text-sm text-muted-foreground">
            <TicketPercent className="size-5 shrink-0" />
            {search.q || search.category
              ? "No offers match this search."
              : "There are no active offers here right now."}
          </p>
        )}
      </section>

      {user?.role === "customer" && !!joined.data?.length && (
        <section className="mt-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">Your stores</h2>
            <Link
              to="/cards"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              Wallet <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {joined.data.slice(0, 6).map((store) => (
              <Link
                key={store.merchant_id}
                to="/m/$slug"
                params={{ slug: store.merchant_slug }}
                className="group flex min-w-0 items-center gap-3 rounded-[18px] border border-border bg-card p-3 transition-shadow hover:card-shadow"
              >
                <MerchantMark name={store.business_name} logoUrl={store.logo_url} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold group-hover:text-primary">
                    {store.business_name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {store.points_balance} points · {store.tier_level}
                  </p>
                </div>
                <span
                  className={cn(
                    "text-xs font-semibold",
                    store.is_open ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {store.is_open ? "Open" : "Closed"}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </section>
      )}
      {openClaim && <VoucherModal claim={openClaim} onClose={() => setOpenClaim(null)} />}
    </>
  );
});
