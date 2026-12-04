import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronRight, Loader2, MapPin, Navigation, Phone, Search, Ticket, X } from "lucide-react";
import { requireAuth } from "@/lib/auth-guard";
import { MobileShell, TopBar } from "@/components/MobileShell";
import type { MerchantDiscoveryItem } from "@/lib/api";
import { CafeDiscoveryMap } from "@/features/store-locator/pages/CafeDiscoveryMap";
import { useUserLocation } from "@/features/store-locator/hooks/useUserLocation";
import { useNearbyCafes } from "@/features/store-locator/hooks/useNearbyCafes";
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

export const Route = createFileRoute("/map")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: "Discover · Zentro" }] }),
  component: MapPage,
});

function MapPage() {
  const navigate = useNavigate();
  const { location, status, refreshing, refresh } = useUserLocation();
  const [radiusKm, setRadiusKm] = useState(DISCOVERY_RADIUS_KM);
  const {
    data: cafes = [],
    isPending,
    isFetching,
    isError,
    refetch,
  } = useNearbyCafes(location, radiusKm);
  const [search, setSearch] = useState("");
  const [highlightedId, setHighlightedId] = useState<MerchantDiscoveryItem["id"] | null>(null);

  // Map pins and list rows are the same array, in the same (nearest-first) order.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cafes;
    return cafes.filter((m) =>
      [m.business_name, m.address, m.business_type].some((text) => text?.toLowerCase().includes(q)),
    );
  }, [cafes, search]);

  function openCafe(slug: string) {
    navigate({ to: "/m/$slug", params: { slug } });
  }

  return (
    <MobileShell wide>
      <TopBar compact />
      <main className="mx-5 pb-8 pt-5 sm:mx-7 sm:pt-7 lg:mx-8">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4 sm:pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
              Around you
            </p>
            <h1 className="mt-1 font-editorial text-[48px] leading-none sm:text-[62px]">
              Discover cafés
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Find a nearby café, check what’s open, and browse its menu.
            </p>
          </div>
          <Link
            to="/offers"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold text-primary hover:bg-muted"
          >
            <Ticket className="size-4" aria-hidden="true" /> Browse offers
          </Link>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4 sm:py-5">
          <div className="flex min-w-0 flex-1 basis-64 gap-2 sm:max-w-xl">
            <div className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-card pl-3 pr-1 focus-within:ring-1 focus-within:ring-primary">
              <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search nearby cafés"
                inputMode="search"
                placeholder="Search nearby cafés…"
                className="min-w-0 flex-1 self-stretch bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted-foreground"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear café search"
                  onClick={() => setSearch("")}
                  className="grid size-[44px] shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Update my location"
              className="grid size-[48px] shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {refreshing ? (
                <Loader2 className="size-4 motion-safe:animate-spin" />
              ) : (
                <Navigation className="size-4" />
              )}
            </button>
          </div>
          <LocationChip status={status} location={location} />
        </div>

        {status !== "ready" || !location ? (
          <LocationPrompt
            status={status === "ready" ? "locating" : status}
            refreshing={refreshing}
            onRetry={refresh}
          />
        ) : (
          <div className="grid items-start gap-5 lg:gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <section
              aria-label="Café map"
              className="isolate min-w-0 overflow-hidden rounded-2xl border border-border bg-card"
            >
              <CafeDiscoveryMap
                className="h-[260px] w-full bg-muted sm:h-[320px] xl:h-[400px]"
                merchants={visible}
                userLocation={location}
                onSelectSlug={openCafe}
                highlightedId={highlightedId}
                onHighlight={setHighlightedId}
              />
            </section>

            <section
              aria-labelledby="nearby-cafes"
              className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-border px-4 py-3 sm:px-5">
                <h2 id="nearby-cafes" className="font-editorial text-[30px] leading-none">
                  Nearby cafés
                </h2>
                {!isPending && !isError && (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    {isFetching && <Loader2 className="size-3 motion-safe:animate-spin" />}
                    {visible.length} within {radiusKm} km
                  </span>
                )}
              </div>

              {isPending ? (
                <div
                  role="status"
                  className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
                >
                  <Loader2 className="size-5 motion-safe:animate-spin" /> Finding cafés…
                </div>
              ) : isError ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-bold">Couldn’t load nearby cafés</p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="mt-2 min-h-[44px] px-3 text-sm font-bold text-primary underline-offset-4 hover:underline"
                  >
                    Try again
                  </button>
                </div>
              ) : cafes.length === 0 ? (
                <NoCafesNearby
                  radiusKm={radiusKm}
                  onWiden={() => setRadiusKm(DISCOVERY_WIDE_RADIUS_KM)}
                />
              ) : visible.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="wrap-break-word text-sm font-bold">
                    No nearby cafés match “{search}”
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-2 min-h-[44px] px-3 text-sm font-bold text-primary underline-offset-4 hover:underline"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <ol className="divide-y divide-border">
                  {visible.map((cafe, index) => (
                    <li key={cafe.id}>
                      <CafeRow
                        cafe={cafe}
                        index={index}
                        highlighted={highlightedId === cafe.id}
                        onHighlight={setHighlightedId}
                        onOpen={() => openCafe(cafe.slug)}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}
      </main>
    </MobileShell>
  );
}

function CafeRow({
  cafe,
  index,
  highlighted,
  onHighlight,
  onOpen,
}: {
  cafe: MerchantDiscoveryItem;
  index: number;
  highlighted: boolean;
  onHighlight: (id: MerchantDiscoveryItem["id"] | null) => void;
  onOpen: () => void;
}) {
  const [failedLogo, setFailedLogo] = useState<string>();
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => onHighlight(cafe.id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(cafe.id)}
      onBlur={() => onHighlight(null)}
      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-5 ${highlighted ? "bg-primary/5" : ""}`}
    >
      <span className="relative shrink-0">
        <span className="grid size-12 place-items-center overflow-hidden rounded-xl bg-muted">
          {cafe.logo_url && failedLogo !== cafe.logo_url ? (
            <img
              src={cafe.logo_url}
              alt=""
              className="size-full object-cover"
              onError={() => setFailedLogo(cafe.logo_url ?? undefined)}
            />
          ) : (
            <span aria-hidden="true" className="font-editorial text-2xl text-primary">
              {cafe.business_name.charAt(0)}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="absolute -left-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground"
        >
          {index + 1}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="min-w-0 wrap-break-word text-sm font-bold">{cafe.business_name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cafe.is_open ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
          >
            {cafe.is_open ? "Open" : "Closed"}
          </span>
        </span>
        {cafe.address && (
          <span className="mt-1 block wrap-break-word text-xs text-muted-foreground">
            {cafe.address}
          </span>
        )}
        {cafe.phone && (
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" aria-hidden="true" /> {cafe.phone}
          </span>
        )}
        {cafe.distance_km != null && (
          <span className="mt-1 flex items-center gap-1 text-xs font-bold text-primary">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />{" "}
            {formatDistance(cafe.distance_km)} away
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
    </button>
  );
}
