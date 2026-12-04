import { MapPin, Phone, ArrowRight, Sparkles } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { formatDistance } from "@/features/store-locator/lib/geo";

export type DiscoveryItem = MerchantDiscoveryItem & {
  rating?: number;
  review_count?: number;
  glow_points?: number;
  banner_url?: string;
};

function distanceLabel(km: number | null) {
  const d = formatDistance(km);
  return d && `${d} away`;
}

function RankBadge({ rank, className = "" }: { rank: number; className?: string }) {
  return (
    <span
      className={`grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-semibold text-primary-foreground ${className}`}
      aria-label={`Map pin ${rank}`}
    >
      {rank}
    </span>
  );
}

function CafeImage({ store, className }: { store: DiscoveryItem; className: string }) {
  const src = store.banner_url || store.logo_url;
  if (src) {
    return (
      <div
        className={className}
        style={{
          backgroundImage: `url(${src})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
    );
  }
  return <div className={`${className} grid place-items-center bg-mist text-4xl`}>☕</div>;
}

function RatingBadge({ store }: { store: DiscoveryItem }) {
  if (!store.rating) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-foreground">
      <span className="text-ember">★</span> {store.rating.toFixed(1)}
      {store.review_count != null && (
        <span className="text-muted-foreground">({store.review_count})</span>
      )}
    </span>
  );
}

function GlowPoints({ store }: { store: DiscoveryItem }) {
  if (!store.glow_points) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-ember">
      <Sparkles className="h-3.5 w-3.5" /> Earn {store.glow_points} Glow Points
    </span>
  );
}

function PhoneLink({ store, className }: { store: DiscoveryItem; className: string }) {
  if (!store.phone) return null;
  return (
    <a
      href={`tel:${store.phone}`}
      onClick={(e) => e.stopPropagation()}
      className={`${className} flex items-center gap-1.5 text-muted-foreground hover:text-foreground`}
    >
      <Phone className="h-3.5 w-3.5 shrink-0" />
      <span>{store.phone}</span>
    </a>
  );
}

export function FeaturedCard({ store, onOpen }: { store: DiscoveryItem; onOpen: () => void }) {
  return (
    <div className="glass-strong overflow-hidden rounded-3xl md:flex">
      <div className="relative h-56 shrink-0 md:h-auto md:w-[42%]">
        <CafeImage store={store} className="h-full w-full" />
        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-amber-400 dark:bg-amber-500 py-1 pl-1 pr-3 text-xs font-semibold text-foreground">
          <RankBadge rank={1} className="h-5 w-5 text-[10px]" /> Nearest to you
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-5 p-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="font-display text-3xl leading-tight text-foreground">
              {store.business_name}
            </h2>
            <RatingBadge store={store} />
          </div>
          {(store.address || store.distance_km !== null) && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>
                {store.address}
                {store.address && store.distance_km !== null && " · "}
                {distanceLabel(store.distance_km)}
              </span>
            </p>
          )}
          <PhoneLink store={store} className="text-sm" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
          <div className="flex flex-col items-start gap-2">
            <GlowPoints store={store} />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                store.is_open
                  ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700"
                  : "bg-mist text-muted-foreground"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${store.is_open ? "bg-emerald-500" : "bg-muted-foreground"}`}
              />
              {store.is_open ? "Open Now" : "Closed"}
            </span>
          </div>

          <button
            onClick={onOpen}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-primary-foreground transition-transform active:scale-95"
          >
            Visit Café <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function CafeGridCard({
  store,
  rank,
  highlighted,
  onOpen,
  onHighlight,
}: {
  store: DiscoveryItem;
  rank: number;
  highlighted: boolean;
  onOpen: () => void;
  onHighlight: (on: boolean) => void;
}) {
  return (
    <div
      onMouseEnter={() => onHighlight(true)}
      onMouseLeave={() => onHighlight(false)}
      className={`glass flex items-stretch gap-3 rounded-3xl p-3 transition-shadow ${highlighted ? "ring-2 ring-ember/40" : ""}`}
    >
      <div className="relative shrink-0">
        <CafeImage store={store} className="h-full min-h-[104px] w-28 rounded-2xl" />
        <RankBadge rank={rank} className="absolute left-2 top-2" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-display text-lg leading-tight text-foreground">
              {store.business_name}
            </p>
            <RatingBadge store={store} />
          </div>
          {(store.address || store.distance_km !== null) && (
            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {store.address}
                {store.address && store.distance_km !== null && " · "}
                {distanceLabel(store.distance_km)}
              </span>
            </p>
          )}
          <PhoneLink store={store} className="text-xs" />
        </div>

        <div className="flex items-end justify-between gap-2 pt-2">
          <div className="flex flex-col items-start gap-1.5">
            <GlowPoints store={store} />
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                store.is_open
                  ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700"
                  : "bg-mist text-muted-foreground"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${store.is_open ? "bg-emerald-500" : "bg-muted-foreground"}`}
              />
              {store.is_open ? "Open Now" : "Closed"}
            </span>
          </div>

          <button
            onClick={onOpen}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-primary-foreground transition-transform active:scale-90"
            aria-label={`Open ${store.business_name}`}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
