// src/features/store-locator/pages/StoresPage.tsx
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MapPin, Loader2, Search, SlidersHorizontal, Coffee, Leaf, Croissant, Percent, Clock, Compass } from "lucide-react";

import { CafeDiscoveryMap } from "@/features/store-locator/components/CafeDiscoveryMap";
import { useUserLocation } from "@/features/store-locator/hooks/useUserLocation";
import { useNearbyCafes } from "@/features/store-locator/hooks/useNearbyCafes";
import {
  LocationChip,
  LocationPrompt,
  NoCafesNearby,
} from "@/features/store-locator/components/DiscoverStates";
import { DISCOVERY_RADIUS_KM, DISCOVERY_WIDE_RADIUS_KM } from "@/features/store-locator/lib/geo";
import { type DiscoveryItem, FeaturedCard, CafeGridCard } from "../components/CafeDirectoryCards";

const FILTERS = [
  { key: "nearby", label: "Nearby", icon: Compass },
  { key: "coffee", label: "Coffee", icon: Coffee },
  { key: "tea", label: "Tea", icon: Leaf },
  { key: "bakery", label: "Bakery", icon: Croissant },
  { key: "rewards", label: "Rewards", icon: Percent },
  { key: "open", label: "Open Now", icon: Clock },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return { text: "Good Morning", emoji: "☀️" };
  if (hour < 17) return { text: "Good Afternoon", emoji: "☀️" };
  return { text: "Good Evening", emoji: "🌙" };
}

export function StoresPage() {
  const { location, status, refreshing, refresh } = useUserLocation();
  const [radiusKm, setRadiusKm] = useState(DISCOVERY_RADIUS_KM);
  const { data: stores = [], isPending, isError, refetch } = useNearbyCafes(location, radiusKm);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("nearby");
  const [highlightedId, setHighlightedId] = useState<DiscoveryItem["id"] | null>(null);
  const navigate = useNavigate();

  const greeting = useMemo(getGreeting, []);

  function openStore(slug: string) {
    navigate({ to: "/m/$slug", params: { slug } });
  }

  // Filtering keeps the backend's nearest-first order. The map, the featured
  // card and the list all render this one array, so pin N is always card N.
  const filtered = useMemo(() => {
    let list: DiscoveryItem[] = stores;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.business_name.toLowerCase().includes(q) ||
          (s.address ?? "").toLowerCase().includes(q) ||
          (s.business_type ?? "").toLowerCase().includes(q),
      );
    }

    if (activeFilter === "open") {
      list = list.filter((s) => s.is_open);
    } else if (activeFilter === "coffee" || activeFilter === "tea" || activeFilter === "bakery") {
      list = list.filter((s) => (s.business_type ?? "").toLowerCase().includes(activeFilter));
    }
    // "rewards" is cosmetic until the backend exposes reward counts on the
    // discovery endpoint; "nearby" is the default (everything in radius).

    return list;
  }, [stores, search, activeFilter]);

  const [featured, ...rest] = filtered;
  const located = status === "ready" && location !== null;

  return (
    <div className="space-y-6 px-5 pb-10 pt-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {greeting.text} <span>{greeting.emoji}</span>
          </p>
          <h1 className="font-display mt-1 text-4xl leading-tight text-foreground sm:text-5xl">
            Discover
            <br />
            <span className="text-ember">Nearby Cafés</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Earn rewards while you sip.</p>
        </div>

        <button
          onClick={refresh}
          disabled={refreshing}
          className="mt-1 disabled:opacity-60"
          aria-label="Update my location"
        >
          <LocationChip status={refreshing ? "locating" : status} location={location} />
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search nearby cafés..."
          className="h-12 w-full rounded-full bg-mist pl-11 pr-11 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none focus:ring-2 focus:ring-ink/15"
        />
        <button
          className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-background text-muted-foreground hover:text-foreground"
          aria-label="Filters"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>

      {/* Filter pills */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
        {FILTERS.map(({ key, label, icon: Icon }) => {
          const active = activeFilter === key;
          return (
            <button
              key={key}
              onClick={() => setActiveFilter(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-ink text-primary-foreground"
                  : "glass text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          );
        })}
      </div>

      {!located ? (
        <LocationPrompt
          status={status === "ready" ? "locating" : status}
          refreshing={refreshing}
          onRetry={refresh}
        />
      ) : isPending ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-400">
          Couldn't load nearby cafés.{" "}
          <button onClick={() => refetch()} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : stores.length === 0 ? (
        <NoCafesNearby radiusKm={radiusKm} onWiden={() => setRadiusKm(DISCOVERY_WIDE_RADIUS_KM)} />
      ) : (
        <>
          {/* Map — square on the left, headline on the right */}
          <section className="glass-strong overflow-hidden rounded-3xl md:flex md:items-stretch">
            <div className="p-4 md:w-1/2 md:p-5">
              <CafeDiscoveryMap
                merchants={filtered}
                userLocation={location}
                onSelectSlug={openStore}
                highlightedId={highlightedId}
                onHighlight={setHighlightedId}
                className="aspect-square w-full overflow-hidden rounded-2xl"
              />
            </div>

            <div className="flex flex-col justify-center gap-3 p-6 md:w-1/2 md:p-10">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-xs font-medium text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" /> {filtered.length} café
                {filtered.length === 1 ? "" : "s"} within {radiusKm} km
              </span>
              <h2 className="font-display text-4xl leading-[1.1] tracking-tight text-foreground sm:text-5xl">
                Find Cafés
                <br />
                <span className="text-ember">on the Map</span>
              </h2>
              <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
                Pins are numbered nearest first, matching the list below. Tap one to see what's
                brewing.
              </p>
            </div>
          </section>

          {filtered.length === 0 ? (
            <div className="glass rounded-3xl py-16 text-center">
              <p className="text-4xl">🔍</p>
              <p className="mt-3 text-sm text-muted-foreground">No nearby cafés match right now</p>
            </div>
          ) : (
            <>
              <FeaturedCard store={featured} onOpen={() => openStore(featured.slug)} />

              {rest.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-display text-2xl text-foreground">Nearby Cafés</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {rest.map((store, index) => (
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
          )}
        </>
      )}
    </div>
  );
}
