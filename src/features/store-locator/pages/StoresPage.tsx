import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Loader2,
  TicketPercent,
  MapPin,
  MapPinOff,
  SearchX,
  Tag,
  X,
} from "lucide-react";
import { Route, type StoresSearch } from "@/router/routes/stores";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { resolveBrandPinColor } from "@/features/brands/lib/brandColor";
import { CafeGridCard, type DiscoveryItem } from "../components/CafeDirectoryCards";
import { CafeDiscoveryMap } from "../components/CafeDiscoveryMap";
import { DiscoverHeader, ResultsToolbar } from "../components/DiscoverControls";
import { DiscoverOffers } from "../components/DiscoverOffers";
import { MapStoreSheet } from "../components/MapStoreSheet";
import { useDiscoveryCafes } from "../hooks/useNearbyCafes";
import { useUserLocation } from "../hooks/useUserLocation";
import { discoveryParams, visibleStores } from "../lib/discover";
import { DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM, type MapSearchArea } from "../lib/geo";

const grid = "grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5";
const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-[13px] font-bold transition-colors hover:bg-mist";
const primaryAction =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#165c39] px-5 text-[13px] font-bold text-white transition-colors hover:bg-[#0e462b]";

function LoadingStores() {
  return (
    <div role="status" aria-label="Loading stores" className={grid}>
      {[0, 1, 2].map((key) => (
        <div
          key={key}
          className="overflow-hidden rounded-[20px] border border-border bg-card motion-safe:animate-pulse"
        >
          <div className="aspect-[2.08] bg-mist" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-2/3 rounded-full bg-mist" />
            <div className="h-3 w-1/2 rounded-full bg-mist" />
            <div className="mt-5 h-10 rounded-[12px] bg-mist" />
          </div>
        </div>
      ))}
    </div>
  );
}

function LocationNotice({
  status,
  onMap,
  update,
}: {
  status: ReturnType<typeof useUserLocation>["status"];
  onMap: () => void;
  update: (patch: Partial<StoresSearch>) => void;
}) {
  const waiting = status === "locating";
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-4 rounded-[20px] border border-border bg-card p-5 md:flex-row md:items-center md:p-6"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
        {waiting ? (
          <Loader2 className="size-6 motion-safe:animate-spin" />
        ) : (
          <MapPinOff className="size-6" />
        )}
      </span>
      <div className="flex-1">
        <h3 className="text-lg font-bold tracking-tight">
          {waiting ? "Finding stores near you…" : "Browse without sharing your location"}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {waiting
            ? "You can search by area or choose a category while you wait."
            : "Search by area, choose a category or pin a spot on the map."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={action} onClick={() => update({ open: true })}>
            <Clock className="size-4" /> Open now
          </button>
          <button className={action} onClick={() => update({ offers: true })}>
            <Tag className="size-4" /> Has offers
          </button>
        </div>
      </div>
      {!waiting && (
        <button type="button" className={primaryAction} onClick={onMap}>
          <MapPin className="size-4" /> Choose on map
        </button>
      )}
    </div>
  );
}

function StoreGrid({
  resultsKey,
  stores,
  brands,
  map,
  highlighted,
  select,
  highlight,
  selectBrand,
}: {
  resultsKey: string;
  stores: DiscoveryItem[];
  brands: Map<string, { brand: NonNullable<DiscoveryItem["brand"]>; count: number }>;
  map: boolean;
  highlighted: number | null;
  select: (id: number) => void;
  highlight: (id: number | null) => void;
  selectBrand: (slug: string) => void;
}) {
  const [shown, setShown] = useState(6);
  useEffect(() => setShown(6), [resultsKey]);
  const remaining = stores.length - shown;
  return (
    <>
      <div className={grid}>
        {stores.slice(0, shown).map((store, index) => (
          <CafeGridCard
            key={store.id}
            store={store}
            eager={!map && index < 2}
            rank={map ? index + 1 : undefined}
            highlighted={highlighted === store.id}
            onSelect={map ? select : undefined}
            onHighlight={map ? highlight : undefined}
            brandCount={store.brand ? brands.get(store.brand.slug)?.count : undefined}
            onSelectBrand={selectBrand}
          />
        ))}
      </div>
      {remaining > 0 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            className={action}
            onClick={() => setShown((current) => current + 6)}
          >
            Show more stores ({remaining}) <ChevronDown className="size-4" />
          </button>
        </div>
      )}
    </>
  );
}

export function StoresPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/stores" });
  const position = useUserLocation();
  const { location, status, manual, coarse, refresh, setManualLocation } = position;
  const located = status === "ready" && !!location;
  const radius = Math.min(search.radius ?? DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM);
  const map = search.view === "map";
  const [mapArea, setMapArea] = useState<MapSearchArea | null>(null);
  const [pickRequest, setPickRequest] = useState(0);
  const [refit, setRefit] = useState(0);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const mapContainer = useRef<HTMLDivElement>(null);

  const closeSheet = useCallback(() => {
    setSelected(null);
    setHighlighted(null);
  }, []);

  const resetArea = useCallback(() => {
    setMapArea(null);
    setRefit((prev) => prev + 1);
    closeSheet();
  }, [closeSheet]);

  const update = useCallback(
    (patch: Partial<StoresSearch>, replace = false) => {
      if (patch.view === "list") setPickRequest(0);
      if ("radius" in patch && patch.radius !== search.radius) resetArea();
      else if (!("offerSort" in patch)) closeSheet();
      void navigate({
        to: "/stores",
        search: (previous) => ({ ...previous, ...patch }),
        replace,
        resetScroll: false,
      });
    },
    [navigate, closeSheet, resetArea, search.radius],
  );

  const selectBrand = useCallback((brand: string) => update({ brand }), [update]);
  const selectStore = useCallback((id: number | null) => {
    setSelected(id);
    setHighlighted(id);
  }, []);

  function clearFilters() {
    if (mapArea) resetArea();
    update({
      q: undefined,
      category: undefined,
      brand: undefined,
      merchant: undefined,
      sort: undefined,
      offerSort: undefined,
      open: undefined,
      offers: undefined,
      branches: undefined,
      radius: undefined,
    });
  }

  function refreshLocation() {
    resetArea();
    refresh();
  }

  function chooseOnMap() {
    closeSheet();
    if (!map) update({ view: "map" });
    setPickRequest((current) => current + 1);
  }

  useEffect(() => {
    if (!map) {
      closeSheet();
    } else if (pickRequest) {
      mapContainer.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center",
      });
    }
  }, [map, pickRequest, closeSheet]);

  const nearby = useMemo(
    () => (located ? { lat: location.lat, lng: location.lng, radiusKm: radius } : null),
    [located, location, radius],
  );
  const area = mapArea ?? nearby;
  const params = discoveryParams(search, area);
  const canDiscover = !!params;
  const storesQuery = useDiscoveryCafes(params ?? {}, canDiscover);
  const stores = useMemo(
    () =>
      canDiscover
        ? visibleStores(
            storesQuery.data ?? [],
            { merchant: search.merchant, sort: search.sort },
            location,
            !!mapArea,
          )
        : [],
    [canDiscover, storesQuery.data, search.merchant, search.sort, location, mapArea],
  );
  const pending = canDiscover && storesQuery.isPending;
  const updating = canDiscover && storesQuery.isFetching;
  const failed = canDiscover && storesQuery.isError && !storesQuery.data;
  const selectedStore = stores.find((store) => store.id === selected) ?? null;
  const brands = useMemo(() => {
    const counts = new Map<string, { brand: NonNullable<DiscoveryItem["brand"]>; count: number }>();
    for (const { brand } of stores) {
      if (!brand) continue;
      const entry = counts.get(brand.slug);
      if (entry) entry.count++;
      else counts.set(brand.slug, { brand, count: 1 });
    }
    return counts;
  }, [stores]);

  const legend = (map ? [...brands.values()] : [])
    .filter(({ brand, count }) => count > 1 || brand.slug === search.brand)
    .sort((a, b) => b.count - a.count);
  const activeBrand = search.brand ? brands.get(search.brand)?.brand : undefined;
  const hasFilters = Boolean(
    search.category ||
    search.brand ||
    search.merchant ||
    search.sort ||
    search.open ||
    search.offers ||
    search.branches ||
    radius !== DISCOVERY_RADIUS_KM,
  );
  const heading = search.brand
    ? "Branches"
    : search.q
      ? "Store results"
      : mapArea
        ? "In this area"
        : located
          ? "Nearby stores"
          : "Stores";
  // Fit once per search, keeping small live GPS changes and hover out of the key.
  const resultsKey = [
    search.q,
    search.category,
    search.brand,
    search.merchant,
    search.open,
    search.offers,
    search.branches,
    search.sort,
    radius,
  ].join("|");
  const chips = [
    { label: "Open now", active: search.open, remove: { open: undefined } },
    { label: "Has offers", active: search.offers, remove: { offers: undefined } },
    { label: "Brand branches", active: search.branches, remove: { branches: undefined } },
    { label: "Selected store", active: search.merchant, remove: { merchant: undefined } },
    {
      label: activeBrand?.name ?? search.brand?.replace(/-/g, " "),
      active: search.brand,
      remove: { brand: undefined },
    },
  ];

  return (
    <MobileShell wide>
      <TopBar
        compact
        right={
          <Link
            to="/offers"
            search={{}}
            aria-label="Explore offers"
            className="mr-1 inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-bold text-accent-foreground transition-colors hover:bg-primary/15 md:mr-2 md:px-4"
          >
            <TicketPercent className="size-[18px]" />{" "}
            <span className="hidden min-[370px]:inline">Offers</span>
          </Link>
        }
      />
      <main className="min-w-0 px-4 pt-4 pb-6 md:px-7 lg:px-8">
        <DiscoverHeader
          search={search}
          update={update}
          radius={radius}
          located={located}
          position={position}
          onRefresh={refreshLocation}
          onMap={chooseOnMap}
        />
        {(hasFilters || mapArea) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
            {mapArea && (
              <button
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3 text-accent-foreground"
                onClick={resetArea}
              >
                <MapPin className="size-3.5" /> Map area <X className="size-3.5" />
              </button>
            )}
            {chips.map(
              ({ label, active, remove }) =>
                active && (
                  <button
                    key={label}
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => update(remove)}
                    className="inline-flex min-h-9 min-w-0 items-center gap-1.5 rounded-full bg-accent px-3 text-accent-foreground"
                  >
                    <span className="truncate">{label}</span> <X className="size-3.5 shrink-0" />
                  </button>
                ),
            )}
            {activeBrand && (
              <Link
                preload={false}
                to="/b/$brandSlug"
                params={{ brandSlug: activeBrand.slug }}
                className="inline-flex min-h-9 items-center gap-1 px-1 font-bold text-primary hover:underline"
              >
                View brand <ArrowRight className="size-3.5" />
              </Link>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-9 px-1 font-bold text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        <section className="mt-5 space-y-4" aria-label="Stores">
          <ResultsToolbar
            search={search}
            update={update}
            located={located}
            count={params && !failed ? stores.length : undefined}
            busy={updating}
            heading={heading}
          />
          {map && (
            <div
              ref={mapContainer}
              className="relative isolate motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
            >
              <CafeDiscoveryMap
                merchants={stores}
                userLocation={location}
                onSelectSlug={(slug) => void navigate({ to: "/m/$slug", params: { slug } })}
                onSelectBrand={selectBrand}
                highlightedId={highlighted}
                onHighlight={setHighlighted}
                selectedId={selected}
                onSelect={selectStore}
                searchArea={mapArea}
                onSearchArea={(center, radiusKm) => {
                  closeSheet();
                  setMapArea({ ...center, radiusKm });
                }}
                onResetArea={resetArea}
                onLocate={() => {
                  if (!located || coarse) refreshLocation();
                  else {
                    closeSheet();
                    setMapArea(null);
                  }
                }}
                manualLocation={manual}
                onSetManualLocation={(point) => {
                  resetArea();
                  setManualLocation(point);
                }}
                onUseGps={refreshLocation}
                pickRequest={pickRequest}
                fitToken={resultsKey + "|" + refit}
                resultsPending={pending || updating}
                busy={updating}
                className="h-[55dvh] min-h-[360px] w-full overflow-hidden rounded-[20px] border border-border"
              />
              <MapStoreSheet
                store={selectedStore}
                onClose={closeSheet}
                onViewStore={(slug) => void navigate({ to: "/m/$slug", params: { slug } })}
                onSelectBrand={selectBrand}
                brandCount={
                  selectedStore?.brand ? brands.get(selectedStore.brand.slug)?.count : undefined
                }
              />
            </div>
          )}
          {map && legend.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
              aria-label="Map pin legend"
            >
              <span>Brand pins</span>
              {legend.slice(0, 4).map(({ brand, count }) => (
                <button
                  key={brand.slug}
                  type="button"
                  onClick={() => selectBrand(brand.slug)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-semibold"
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: resolveBrandPinColor(brand.theme_color, brand.slug) }}
                  />
                  {brand.name} · {count}
                </button>
              ))}
              {legend.length > 4 && <span>+{legend.length - 4} more</span>}
            </div>
          )}
          {!params ? (
            !map && <LocationNotice status={status} onMap={chooseOnMap} update={update} />
          ) : pending || (updating && !stores.length) ? (
            <LoadingStores />
          ) : failed ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border bg-card p-5"
            >
              <p>Couldn’t load stores. Check your connection and try again.</p>
              <button type="button" className={action} onClick={() => void storesQuery.refetch()}>
                Try again
              </button>
            </div>
          ) : stores.length === 0 ? (
            <div
              role="status"
              className="rounded-[20px] border border-border bg-card px-5 py-9 text-center"
            >
              <SearchX className="mx-auto size-7 text-muted-foreground" />
              <h3 className="mt-3 text-lg font-bold">
                {hasFilters || search.q
                  ? "No stores match your filters"
                  : mapArea
                    ? "No stores in this area"
                    : `No stores within ${radius} km`}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different area or category.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {(hasFilters || search.q) && (
                  <button type="button" onClick={clearFilters} className={action}>
                    Reset search
                  </button>
                )}
                {mapArea ? (
                  <button type="button" onClick={resetArea} className={primaryAction}>
                    Clear map area
                  </button>
                ) : located && radius < DISCOVERY_WIDE_RADIUS_KM ? (
                  <button
                    type="button"
                    onClick={() => update({ radius: DISCOVERY_WIDE_RADIUS_KM })}
                    className={primaryAction}
                  >
                    Search within {DISCOVERY_WIDE_RADIUS_KM} km
                  </button>
                ) : (
                  <button type="button" onClick={chooseOnMap} className={primaryAction}>
                    Choose on map
                  </button>
                )}
              </div>
            </div>
          ) : (
            <StoreGrid
              resultsKey={resultsKey}
              stores={stores}
              brands={brands}
              map={map}
              highlighted={selected ?? highlighted}
              select={selectStore}
              highlight={setHighlighted}
              selectBrand={selectBrand}
            />
          )}
        </section>
        <DiscoverOffers
          search={search}
          area={area}
          searchingMap={!!mapArea}
          locating={status === "locating"}
          update={update}
        />
      </main>
    </MobileShell>
  );
}
