import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronDown, WalletCards } from "lucide-react";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { useAuth } from "@/shared/lib/auth";
import { useDebouncedValue } from "@/shared/hooks/use-debounce";
import { cn } from "@/shared/lib/utils";
import { type OfferClaim, type PublicOffer } from "@/features/offers/api/offers";

import { VoucherModal } from "../components/VoucherModal";

import { categoryIcon } from "../lib/categories";
import { useClaimOffer, useMyOffers, useOfferAreas, useOfferCategories } from "../hooks/useOffers";
import { microLabel } from "../lib/ui";
import { useOfferList } from "../hooks/useOfferQueries";
import { OfferSearchControls } from "../components/OfferSearchControls";
import { OfferAreaFilter } from "../components/OfferAreaFilter";
import { OfferResults } from "../components/OfferResults";
import { type Place, chip, chipOn, chipOff } from "../components/OffersPresentation";
import { readManualLocation } from "@/features/store-locator/lib/manualLocation";
import { bucketCoord } from "@/features/store-locator/hooks/useNearbyCafes";
const VISIBLE_CATEGORIES = 5;

export function OffersPage() {
  const { user } = useAuth();
  const isCustomer = user?.role === "customer";
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 350);
  const [category, setCategory] = useState("");
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [place, setPlace] = useState<Place>({ kind: "any" });
  const [radius, setRadius] = useState<number>(10);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [openClaim, setOpenClaim] = useState<OfferClaim | null>(null);
  const areaSelect = useRef<HTMLSelectElement>(null);

  const categories = useOfferCategories();
  const areas = useOfferAreas();
  const saved = useMyOffers("available", isCustomer);
  const { claim, pendingId } = useClaimOffer("/offers");

  const filters = useMemo(
    () => ({
      q: q || undefined,
      category: category || undefined,
      ...(place.kind === "near"
        ? { lat: bucketCoord(place.lat), lng: bucketCoord(place.lng), radius_km: radius }
        : {}),
      ...(place.kind === "area" ? { city: place.city, area: place.area || undefined } : {}),
    }),
    [q, category, place, radius],
  );

  const list = useOfferList(filters, Boolean(user));
  const offers = list.data?.pages.flatMap((p) => p.results) ?? [];
  const total = list.data?.pages[0]?.count ?? 0;
  const filtered = Boolean(q || category || place.kind !== "any");

  function locate() {
    setLocationError(null);
    if (typeof window === "undefined" || !("geolocation" in navigator) || !window.isSecureContext) {
      setLocationError("We couldn't access your location.");
      return;
    }
    const pinned = readManualLocation();
    if (pinned) {
      setPlace({ kind: "near", lat: pinned.lat, lng: pinned.lng });
      setLocating(false);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({ kind: "near", lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError("We couldn't access your location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 },
    );
  }

  function resetFilters() {
    setSearch("");
    setCategory("");
    setPlace({ kind: "any" });
    setRadius(10);
    setLocationError(null);
  }

  async function onGet(offer: PublicOffer) {
    const result = await claim(offer);
    if (!result) return;
    if (result.created) {
      toast.success("Offer saved to your wallet", {
        action: { label: "View ticket", onClick: () => setOpenClaim(result.claim) },
      });
    } else {
      setOpenClaim(result.claim);
    }
  }

  const allCategories = [{ slug: "", name: "All" }, ...(categories.data ?? [])];
  const selectedHidden = allCategories.findIndex((c) => c.slug === category) > VISIBLE_CATEGORIES;
  const visibleCategories =
    showAllCategories || selectedHidden
      ? allCategories
      : allCategories.slice(0, VISIBLE_CATEGORIES + 1);
  const hasMore = allCategories.length > VISIBLE_CATEGORIES + 1;
  const areaValue = place.kind === "area" ? `${place.city}|${place.area}` : "";
  const savedCount = saved.data?.length ?? 0;

  return (
    <MobileShell wide>
      <TopBar />
      <div className="px-5 sm:px-6 lg:px-8">
        <header className="mt-5 flex items-end justify-between gap-4 lg:mt-8">
          <div className="min-w-0">
            <p className={cn(microLabel, "text-muted-foreground")}>Discover</p>
            <h1 className="mt-1 text-[40px] font-extrabold leading-none tracking-[-0.035em] text-foreground lg:text-[54px]">
              Offers
            </h1>
            <p className="mt-2 text-[15px] text-muted-foreground lg:text-base">
              Exclusive deals from places you'll love.
            </p>
          </div>
          {isCustomer && (
            <Link
              to="/offers/mine"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-border bg-card px-3.5 text-sm font-bold text-foreground transition-colors hover:bg-muted"
            >
              <WalletCards className="h-4 w-4" aria-hidden="true" />
              My Offers
              {savedCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">
                  {savedCount}
                  <span className="sr-only"> saved</span>
                </span>
              )}
            </Link>
          )}
        </header>

        {/* Search + filters */}
        <OfferSearchControls
          search={search}
          setSearch={setSearch}
          setFiltersOpen={setFiltersOpen}
          filtersOpen={filtersOpen}
          radius={radius}
          setRadius={setRadius}
          place={place}
          locate={locate}
          filtered={filtered}
          resetFilters={resetFilters}
        />

        {/* Categories: scroll on phones, wrap on desktop */}
        <div
          className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar edge-fade-x sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:mask-none"
          role="group"
          aria-label="Categories"
        >
          {visibleCategories.map((c) => {
            const Icon = categoryIcon(c.slug || "all");
            const on = category === c.slug;
            return (
              <button
                key={c.slug || "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(c.slug)}
                className={cn(chip, on ? chipOn : chipOff)}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {c.name}
              </button>
            );
          })}
          {hasMore && !selectedHidden && (
            <button
              type="button"
              onClick={() => setShowAllCategories((v) => !v)}
              aria-expanded={showAllCategories}
              className={cn(chip, chipOff)}
            >
              {showAllCategories ? "Less" : "More"}
              <ChevronDown
                className={cn("h-4 w-4 transition-transform", showAllCategories && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {/* Location */}
        <OfferAreaFilter
          place={place}
          setPlace={setPlace}
          locate={locate}
          locating={locating}
          radius={radius}
          areaSelect={areaSelect}
          areaValue={areaValue}
          setLocationError={setLocationError}
          areas={areas}
        />
        {locationError && (
          <p
            className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"
            role="status"
          >
            {locationError}
            <button
              type="button"
              onClick={() => areaSelect.current?.focus()}
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              Choose an area
            </button>
          </p>
        )}
      </div>

      {/* Results */}
      <OfferResults
        list={list}
        total={total}
        place={place}
        offers={offers}
        filtered={filtered}
        resetFilters={resetFilters}
        pendingId={pendingId}
        onGet={onGet}
      />

      {openClaim && <VoucherModal claim={openClaim} onClose={() => setOpenClaim(null)} />}
    </MobileShell>
  );
}
