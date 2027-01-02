import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Loader2, Navigation, Search } from "lucide-react";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { CafeDiscoveryMap } from "@/features/store-locator/components/CafeDiscoveryMap";
import { useUserLocation } from "@/features/store-locator/hooks/useUserLocation";
import { useNearbyCafes } from "@/features/store-locator/hooks/useNearbyCafes";
import {
  LocationChip,
  LocationPrompt,
  NoCafesNearby,
} from "@/features/store-locator/components/DiscoverStates";
import { DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM } from "@/features/store-locator/lib/geo";
import { CafeRow } from "../components/NearbyCafeRow";

export function MapPage() {
  const navigate = useNavigate();
  const { location, status, refreshing, manual, refresh, setManualLocation } = useUserLocation();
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
      [m.business_name, m.address, m.business_type, m.brand?.name].some((text) =>
        text?.toLowerCase().includes(q),
      ),
    );
  }, [cafes, search]);

  function openCafe(slug: string) {
    navigate({ to: "/m/$slug", params: { slug } });
  }

  return (
    <MobileShell>
      <TopBar title="Discover" />
      <main className="px-5">
        <div className="pb-3">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search nearby cafés"
                inputMode="search"
                placeholder="Search nearby cafés…"
                className="h-11 w-full rounded-2xl bg-mist pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ink/20"
              />
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Update my location"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink-contrast text-primary-foreground disabled:opacity-50"
            >
              {refreshing ? (
                <Loader2 className="size-4 motion-safe:animate-spin" />
              ) : (
                <Navigation className="size-4" />
              )}
            </button>
          </div>
          <div className="mt-2 flex justify-center">
            <LocationChip status={status} location={location} manual={manual} />
          </div>
        </div>

        {status !== "ready" || !location ? (
          <LocationPrompt
            status={status === "ready" ? "locating" : status}
            refreshing={refreshing}
            onRetry={refresh}
          />
        ) : (
          <>
            <section aria-label="Café map" className="isolate mb-4">
              <CafeDiscoveryMap
                merchants={visible}
                userLocation={location}
                onSelectSlug={openCafe}
                onSelectBrand={(brand) =>
                  navigate({ to: "/stores", search: { view: "map", brand } })
                }
                highlightedId={highlightedId}
                onHighlight={setHighlightedId}
                selectedId={highlightedId}
                onSelect={setHighlightedId}
                onLocate={refresh}
                manualLocation={manual}
                onSetManualLocation={setManualLocation}
                onUseGps={refresh}
              />
            </section>

            <section aria-labelledby="nearby-cafes">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="nearby-cafes" className="font-display text-2xl text-foreground">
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
                <div role="status" className="flex justify-center py-12 text-muted-foreground">
                  <Loader2 className="size-6 motion-safe:animate-spin" />
                  <span className="sr-only">Finding cafés…</span>
                </div>
              ) : isError ? (
                <div className="glass rounded-3xl p-8 text-center">
                  <p className="text-sm font-medium text-foreground">Couldn’t load nearby cafés</p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="mt-2 text-xs font-semibold text-ember underline"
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
                <div className="glass rounded-3xl p-8 text-center">
                  <p className="wrap-break-word text-sm font-medium text-foreground">
                    No nearby cafés match “{search}”
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-2 text-xs font-semibold text-ember underline"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <ol className="space-y-3 pb-4">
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
          </>
        )}
      </main>
    </MobileShell>
  );
}
