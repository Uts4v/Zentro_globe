import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Clock,
  List,
  Loader2,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

import { CafeDiscoveryMap } from "@/features/store-locator/components/CafeDiscoveryMap";
import { useUserLocation } from "@/features/store-locator/hooks/useUserLocation";
import { useDiscoveryCafes } from "@/features/store-locator/hooks/useNearbyCafes";
import {
  LocationChip,
  LocationPrompt,
  NoCafesNearby,
} from "@/features/store-locator/components/DiscoverStates";
import {
  DISCOVERY_RADIUS_KM,
  DISCOVERY_WIDE_RADIUS_KM,
  formatDistance,
} from "@/features/store-locator/lib/geo";
import {
  CafeGridCard,
  FeaturedCard,
  type DiscoveryItem,
} from "@/features/store-locator/components/CafeDirectoryCards";
import { offersApi, type OfferClaim, type PublicOffer } from "@/features/offers/api/offers";
import { OfferCard } from "@/features/offers/components/OfferCard";
import { VoucherModal } from "@/features/offers/components/VoucherModal";
import { useClaimOffer, useOfferCategories } from "@/features/offers/hooks/useOffers";
import { categoryIcon } from "@/features/offers/lib/categories";
import { customerApi } from "@/features/customer-management/api/customer";
import { useAuth } from "@/shared/lib/auth";
import { useDebouncedValue } from "@/shared/hooks/use-debounce";
import { Route } from "@/router/routes/stores";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { cn } from "@/shared/lib/utils";

type StoreSort = "distance" | "featured" | "offers" | "name" | "recommended";
type OfferSort = "recommended" | "popular" | "discount" | "latest" | "trending";

type StoreSearch = {
  view: "list" | "map";
  q?: string;
  category?: string;
  merchant?: string;
  sort?: StoreSort;
  offerSort?: OfferSort;
  radius?: number;
  open?: boolean;
  offers?: boolean;
};

const STORE_SORT_OPTIONS: Array<{ value: StoreSort | ""; label: string }> = [
  { value: "", label: "Nearest" },
  { value: "recommended", label: "Recommended" },
  { value: "offers", label: "Most offers" },
  { value: "name", label: "A–Z" },
];

const OFFER_SORT_OPTIONS: Array<{ value: OfferSort; label: string }> = [
  { value: "recommended", label: "Recommended" },
  { value: "popular", label: "Popular" },
  { value: "discount", label: "Biggest discount" },
  { value: "latest", label: "Newest" },
];

const RADII = [5, 10, 25, 50];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function OfferSection({
  eyebrow,
  title,
  subtitle,
  offers,
  loading,
  pendingId,
  onGet,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  offers: PublicOffer[];
  loading: boolean;
  pendingId: number | null;
  onGet: (offer: PublicOffer) => void;
  action?: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">{eyebrow}</p>
          <h2 className="font-display text-2xl leading-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {loading ? (
        <div className="glass flex items-center gap-3 rounded-3xl p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading offers…
        </div>
      ) : offers.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              onGet={() => onGet(offer)}
              busy={pendingId === offer.id}
            />
          ))}
        </div>
      ) : (
        <div className="glass rounded-3xl p-6">
          <p className="font-medium text-foreground">No offers here right now</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Check back soon or explore all live offers.
          </p>
        </div>
      )}
    </section>
  );
}

export function StoresPage() {
  const searchParams = Route.useSearch() as StoreSearch;
  const navigate = useNavigate();
  const { user } = useAuth();
  const isCustomer = user?.role === "customer";
  const { location, status, refreshing, refresh } = useUserLocation();
  const [searchInput, setSearchInput] = useState(searchParams.q ?? "");
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const [highlightedId, setHighlightedId] = useState<DiscoveryItem["id"] | null>(null);
  const [openClaim, setOpenClaim] = useState<OfferClaim | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const categories = useOfferCategories();
  const { claim, pendingId } = useClaimOffer("/stores");

  const radiusKm = searchParams.radius ?? DISCOVERY_RADIUS_KM;
  const view = searchParams.view;
  const located = status === "ready" && location !== null;
  const greeting = useMemo(getGreeting, []);

  function buildSearch(patch: Partial<StoreSearch>): StoreSearch {
    return {
      view: searchParams.view,
      q: searchParams.q,
      category: searchParams.category,
      merchant: searchParams.merchant,
      sort: searchParams.sort,
      offerSort: searchParams.offerSort,
      radius: searchParams.radius,
      open: searchParams.open,
      offers: searchParams.offers,
      ...patch,
    };
  }

  function updateSearch(patch: Partial<StoreSearch>, replace = false) {
    void navigate({ to: "/stores", search: buildSearch(patch), replace });
  }

  useEffect(() => {
    setSearchInput(searchParams.q ?? "");
  }, [searchParams.q]);

  useEffect(() => {
    if ((searchParams.q ?? "") === debouncedSearch) return;
    updateSearch({ q: debouncedSearch || undefined }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const canDiscover = located || Boolean(debouncedSearch || searchParams.category);
  const storeParams = {
    ...(located && location ? { lat: location.lat, lng: location.lng, radius_km: radiusKm } : {}),
    ...(debouncedSearch ? { q: debouncedSearch } : {}),
    ...(searchParams.category ? { category: searchParams.category } : {}),
    ...(searchParams.sort ? { sort: searchParams.sort } : {}),
    ...(searchParams.open ? { open: true } : {}),
    ...(searchParams.offers ? { has_offers: true } : {}),
    limit: 60,
  };

  const storesQuery = useDiscoveryCafes(storeParams, canDiscover);
  const stores = useMemo(() => storesQuery.data ?? [], [storesQuery.data]);
  const visibleStores = useMemo(
    () =>
      searchParams.merchant ? stores.filter((s) => String(s.id) === searchParams.merchant) : stores,
    [stores, searchParams.merchant],
  );

  const offerLocation =
    located && location ? { lat: location.lat, lng: location.lng, radius_km: radiusKm } : {};
  const offerFilter = {
    ...offerLocation,
    ...(debouncedSearch ? { q: debouncedSearch } : {}),
    ...(searchParams.category ? { category: searchParams.category } : {}),
  };

  const offersQuery = useQuery({
    queryKey: ["offers", "discover", "near-you", offerFilter, searchParams.offerSort],
    queryFn: () =>
      offersApi.list({
        ...offerFilter,
        sort: searchParams.offerSort ?? "recommended",
        limit: 6,
      }),
    staleTime: 60_000,
  });
  const nearbyOffers = offersQuery.data?.results ?? [];

  const trendingQuery = useQuery({
    queryKey: [
      "offers",
      "discover",
      "trending",
      offerLocation,
      debouncedSearch,
      searchParams.category,
    ],
    queryFn: () =>
      offersApi.list({
        ...offerFilter,
        sort: "trending",
        limit: 6,
      }),
    staleTime: 60_000,
  });
  const trendingOffers = trendingQuery.data?.results ?? [];

  const latestQuery = useQuery({
    queryKey: [
      "offers",
      "discover",
      "latest",
      offerLocation,
      debouncedSearch,
      searchParams.category,
    ],
    queryFn: () =>
      offersApi.list({
        ...offerFilter,
        sort: "latest",
        limit: 6,
      }),
    staleTime: 60_000,
  });
  const latestOffers = latestQuery.data?.results ?? [];

  const joinedQuery = useQuery({
    queryKey: ["customer", "joined-merchants"],
    queryFn: customerApi.joinedMerchants,
    enabled: isCustomer,
    staleTime: 60_000,
  });
  const joinedStores = joinedQuery.data ?? [];

  const featuredStore = visibleStores.find((s) => s.is_featured) ?? visibleStores[0];
  const restStores = featuredStore
    ? visibleStores.filter((s) => s.id !== featuredStore.id)
    : visibleStores;

  function openStore(slug: string) {
    void navigate({ to: "/m/$slug", params: { slug } });
  }

  async function onGetOffer(offer: PublicOffer) {
    const result = await claim(offer);
    if (result) setOpenClaim(result.claim);
  }

  function clearFilters() {
    setSearchInput("");
    updateSearch({
      q: undefined,
      category: undefined,
      merchant: undefined,
      sort: undefined,
      offerSort: undefined,
      open: undefined,
      offers: undefined,
    });
  }

  const hasActiveFilters = Boolean(
    debouncedSearch ||
    searchParams.category ||
    searchParams.merchant ||
    searchParams.sort ||
    searchParams.open ||
    searchParams.offers,
  );
  const allCategories = [{ slug: "", name: "All", icon: "all" }, ...(categories.data ?? [])];

  return (
    <MobileShell wide>
      <TopBar />
      <div className="space-y-7 px-5 pb-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {greeting} <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden="true" />
            </p>
            <h1 className="mt-1 font-display text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Discover <span className="text-ember">nearby</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Real offers from places around you — browse stores, claim deals and save them to your
              wallet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="disabled:opacity-60"
              aria-label="Update my location"
            >
              <LocationChip status={refreshing ? "locating" : status} location={location} />
            </button>
            <div className="inline-flex rounded-full border border-border bg-card p-1">
              <button
                type="button"
                onClick={() => updateSearch({ view: "list" })}
                aria-pressed={view === "list"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  view === "list"
                    ? "bg-ink text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => updateSearch({ view: "map" })}
                aria-pressed={view === "map"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  view === "map"
                    ? "bg-ink text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>
          </div>
        </header>

        {/* Search + quick filters */}
        <section className="space-y-3" aria-label="Search and filters">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search stores, offers, categories or areas…"
                aria-label="Search Discover"
                enterKeyHint="search"
                className="h-12 w-full rounded-2xl border border-border bg-card pl-11 pr-11 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-ring"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-mist hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateSearch({ open: searchParams.open ? undefined : true })}
                aria-pressed={Boolean(searchParams.open)}
                className={cn(
                  "inline-flex h-12 items-center gap-1.5 rounded-2xl border px-4 text-sm font-medium transition-colors",
                  searchParams.open
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Clock className="h-4 w-4" /> Open now
              </button>
              <button
                type="button"
                onClick={() => updateSearch({ offers: searchParams.offers ? undefined : true })}
                aria-pressed={Boolean(searchParams.offers)}
                className={cn(
                  "inline-flex h-12 items-center gap-1.5 rounded-2xl border px-4 text-sm font-medium transition-colors",
                  searchParams.offers
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Tag className="h-4 w-4" /> Has offers
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
                aria-label="More filters"
                className={cn(
                  "grid h-12 w-12 place-items-center rounded-2xl border transition-colors sm:hidden",
                  filtersOpen
                    ? "border-ink bg-ink text-primary-foreground"
                    : "border-border bg-card text-foreground",
                )}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Categories */}
          <div
            className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0"
            role="group"
            aria-label="Categories"
          >
            {allCategories.map((c) => {
              const Icon = categoryIcon(c.slug || "all");
              const on = (searchParams.category ?? "") === c.slug;
              return (
                <button
                  key={c.slug || "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => updateSearch({ category: c.slug || undefined })}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                    on
                      ? "border-ink bg-ink text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {c.name}
                </button>
              );
            })}
          </div>

          {/* Sort / radius row */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground">
              <span>Sort stores</span>
              <select
                value={searchParams.sort ?? ""}
                onChange={(e) =>
                  updateSearch({ sort: (e.target.value || undefined) as StoreSort | undefined })
                }
                className="bg-transparent text-xs font-semibold text-foreground outline-none"
              >
                {STORE_SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <div
              className={cn(
                "items-center gap-1 rounded-full border border-border bg-card p-1",
                filtersOpen ? "flex" : "hidden sm:flex",
              )}
              aria-label="Search radius"
            >
              {RADII.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => updateSearch({ radius: km })}
                  aria-pressed={radiusKm === km}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    radiusKm === km
                      ? "bg-ink text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>
        </section>

        {/* Map view */}
        {view === "map" && (
          <section className="glass-strong overflow-hidden rounded-3xl p-4 sm:p-5">
            {visibleStores.length > 0 || located ? (
              <>
                <CafeDiscoveryMap
                  merchants={visibleStores}
                  userLocation={location}
                  onSelectSlug={openStore}
                  highlightedId={highlightedId}
                  onHighlight={setHighlightedId}
                  className="h-[55vh] min-h-[360px] w-full overflow-hidden rounded-2xl"
                />
                {highlightedId != null && (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-mist px-4 py-3">
                    {(() => {
                      const selected = visibleStores.find((s) => s.id === highlightedId);
                      if (!selected) return null;
                      return (
                        <>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {selected.business_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {formatDistance(selected.distance_km)
                                ? `${formatDistance(selected.distance_km)} away`
                                : [selected.area, selected.city].filter(Boolean).join(", ")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openStore(selected.slug)}
                            className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-primary-foreground"
                          >
                            View store
                          </button>
                        </>
                      );
                    })()}
                  </div>
                )}
              </>
            ) : (
              <LocationPrompt
                status={status === "ready" ? "locating" : status}
                refreshing={refreshing}
                onRetry={refresh}
              />
            )}
          </section>
        )}

        {/* Stores */}
        {!canDiscover ? (
          <section className="space-y-3">
            <LocationPrompt
              status={status === "ready" ? "locating" : status}
              refreshing={refreshing}
              onRetry={refresh}
            />
            <p className="text-center text-xs text-muted-foreground">
              You can still search by store, category or area above without sharing your location.
            </p>
          </section>
        ) : storesQuery.isPending ? (
          <div className="flex min-h-[24vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : storesQuery.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-400">
            Couldn't load nearby stores.{" "}
            <button
              type="button"
              onClick={() => void storesQuery.refetch()}
              className="font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : visibleStores.length === 0 ? (
          hasActiveFilters ? (
            <div className="glass rounded-3xl px-6 py-12 text-center">
              <p className="text-3xl" aria-hidden="true">
                🔍
              </p>
              <p className="mt-3 font-medium text-foreground">No stores match these filters</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different search, category, or a wider radius.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Clear filters
                </button>
                {located && radiusKm < DISCOVERY_WIDE_RADIUS_KM && (
                  <button
                    type="button"
                    onClick={() => updateSearch({ radius: DISCOVERY_WIDE_RADIUS_KM })}
                    className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-mist"
                  >
                    Search within {DISCOVERY_WIDE_RADIUS_KM} km
                  </button>
                )}
              </div>
            </div>
          ) : located ? (
            <NoCafesNearby
              radiusKm={radiusKm}
              onWiden={() => updateSearch({ radius: DISCOVERY_WIDE_RADIUS_KM })}
            />
          ) : null
        ) : view === "list" ? (
          <>
            {featuredStore && (
              <section aria-label="Featured store">
                <FeaturedCard store={featuredStore} onOpen={() => openStore(featuredStore.slug)} />
              </section>
            )}
            {restStores.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">
                      Nearby stores
                    </p>
                    <h2 className="font-display text-2xl text-foreground sm:text-3xl">
                      Places around you
                    </h2>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {visibleStores.length} store{visibleStores.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {restStores.map((store, index) => (
                    <CafeGridCard
                      key={store.id}
                      store={store}
                      rank={index + 2}
                      highlighted={highlightedId === store.id}
                      onHighlight={(on) => setHighlightedId(on ? store.id : null)}
                      onOpen={() => openStore(store.slug)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <section className="space-y-3">
            <h2 className="font-display text-2xl text-foreground">Stores on the map</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleStores.map((store, index) => (
                <CafeGridCard
                  key={store.id}
                  store={store}
                  rank={index + 1}
                  highlighted={highlightedId === store.id}
                  onHighlight={(on) => setHighlightedId(on ? store.id : null)}
                  onOpen={() => openStore(store.slug)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Offers near you */}
        <OfferSection
          eyebrow="Offers near you"
          title="Real deals, ready to claim"
          subtitle="Save to your wallet or redeem at the counter."
          offers={nearbyOffers.slice(0, 3)}
          loading={offersQuery.isPending}
          pendingId={pendingId}
          onGet={(offer) => void onGetOffer(offer)}
          action={
            <div className="flex shrink-0 items-center gap-2">
              <select
                aria-label="Sort offers"
                value={searchParams.offerSort ?? "recommended"}
                onChange={(e) => updateSearch({ offerSort: e.target.value as OfferSort })}
                className="h-9 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground outline-none"
              >
                {OFFER_SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <Link
                to="/offers"
                search={{}}
                className="text-sm font-medium text-ember underline-offset-4 hover:underline"
              >
                All offers
              </Link>
            </div>
          }
        />

        {/* Joined stores */}
        {isCustomer && joinedStores.length > 0 && (
          <section className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">
                From your stores
              </p>
              <h2 className="font-display text-2xl text-foreground sm:text-3xl">
                Your loyalty spots
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {joinedStores.slice(0, 6).map((store) => (
                <Link
                  key={store.merchant_id}
                  to="/m/$slug"
                  params={{ slug: store.merchant_slug }}
                  className="glass group flex items-center gap-3 rounded-2xl p-3 transition-all hover:-translate-y-0.5 hover:shadow-soft"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-base font-bold text-primary-foreground">
                    {store.logo_url ? (
                      <img
                        src={store.logo_url}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      store.business_name.charAt(0)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground group-hover:text-ember">
                      {store.business_name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {store.points_balance} points · {store.tier_level}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                      store.is_open
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                        : "bg-mist text-muted-foreground",
                    )}
                  >
                    {store.is_open ? "Open" : "Closed"}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Trending */}
        {trendingOffers.length > 0 && (
          <OfferSection
            eyebrow="Trending now"
            title="What people are grabbing"
            offers={trendingOffers.slice(0, 3)}
            loading={trendingQuery.isPending}
            pendingId={pendingId}
            onGet={(offer) => void onGetOffer(offer)}
            action={
              <Link
                to="/offers"
                search={{}}
                className="text-sm font-medium text-ember underline-offset-4 hover:underline"
              >
                Browse all
              </Link>
            }
          />
        )}

        {/* Latest */}
        {latestOffers.length > 0 && (
          <OfferSection
            eyebrow="New this week"
            title="Fresh offers"
            offers={latestOffers.slice(0, 3)}
            loading={latestQuery.isPending}
            pendingId={pendingId}
            onGet={(offer) => void onGetOffer(offer)}
            action={
              <Link
                to="/offers"
                search={{}}
                className="text-sm font-medium text-ember underline-offset-4 hover:underline"
              >
                See more
              </Link>
            }
          />
        )}
      </div>
      {openClaim && <VoucherModal claim={openClaim} onClose={() => setOpenClaim(null)} />}
    </MobileShell>
  );
}
