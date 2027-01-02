import { memo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Clock, MapPin, Navigation, Phone, Star, TicketPercent } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { cn } from "@/shared/lib/utils";
import { BrandBranchBadge } from "@/features/brands/components/BrandBranchBadge";
import { categoryIcon } from "@/features/offers/lib/categories";
import { formatDistance, toLatLng } from "../lib/geo";
import { storeHoursLabel, storePlace } from "../lib/discover";

export type DiscoveryItem = MerchantDiscoveryItem;

const storefronts = [
  "bg-[#d6e9de] text-[#28634c]",
  "bg-[#f8e3ce] text-[#a65434]",
  "bg-[#e2e5f2] text-[#52597e]",
  "bg-[#f8edc9] text-[#8a662f]",
];

function StoreCover({ store, eager }: { store: DiscoveryItem; eager: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const cover = [
    store.cover_url,
    store.banner_url,
    ...(store.photos ?? []).map((photo) => photo.image_url),
  ].find((url) => url && url !== store.logo_url && !failed.includes(url));
  const src = cover || (store.logo_url && !failed.includes(store.logo_url) && store.logo_url);
  const Icon = categoryIcon(store.primary_category_detail?.slug);
  const image = src && (
    <img
      src={src}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed((urls) => [...urls, src])}
      className={cn(
        "motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105",
        cover
          ? "size-full object-cover"
          : "size-20 rounded-[18px] bg-white object-contain p-1 shadow-sm",
      )}
    />
  );

  if (cover) return image;
  return (
    <div
      className={cn(
        "relative grid size-full place-items-center overflow-hidden",
        storefronts[store.id % storefronts.length],
      )}
      aria-hidden="true"
    >
      <div className="absolute inset-x-0 top-0 h-[24%] rounded-b-[12px] bg-[repeating-linear-gradient(90deg,currentColor_0_24px,white_24px_48px)] opacity-20" />
      <div className="absolute inset-x-[10%] bottom-0 h-[65%] rounded-t-[14px] border-x-[6px] border-t-[6px] border-current opacity-10" />
      <div className="relative mt-6">
        {image || <Icon className="size-12" strokeWidth={1.45} />}
      </div>
    </div>
  );
}

type CardProps = {
  store: DiscoveryItem;
  eager?: boolean;
  rank?: number;
  highlighted?: boolean;
  onSelect?: (id: number) => void;
  onHighlight?: (id: number | null) => void;
  brandCount?: number;
  onSelectBrand: (slug: string) => void;
};

const actionClass =
  "relative inline-grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground focus-visible:outline-primary";

export const CafeGridCard = memo(function CafeGridCard({
  store,
  eager = false,
  rank,
  highlighted,
  onSelect,
  onHighlight,
  brandCount,
  onSelectBrand,
}: CardProps) {
  const open = store.is_open_now ?? store.is_open;
  const offer = store.top_offers?.[0];
  const count = store.active_offers_count ?? 0;
  const distance = formatDistance(store.distance_km);
  const point = toLatLng(store.latitude, store.longitude);
  const place = storePlace(store) || store.address;
  const category = store.primary_category_detail?.name || store.business_type?.replace(/_/g, " ");
  const hours = storeHoursLabel(store);
  const titleClass =
    "block w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset";

  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-card card-shadow transition-shadow hover:card-shadow-hover",
        highlighted && "ring-2 ring-primary",
      )}
      onMouseEnter={onHighlight ? () => onHighlight(store.id) : undefined}
      onMouseLeave={onHighlight ? () => onHighlight(null) : undefined}
    >
      <div className="relative aspect-[2.08] w-full overflow-hidden bg-mist">
        <StoreCover store={store} eager={eager} />
        <div className="absolute inset-x-3 top-3 flex items-center gap-2 text-[11px] font-bold">
          {rank != null && point && (
            <span className="grid size-7 place-items-center rounded-full bg-[#173e30] text-white shadow-sm">
              {rank}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[#263c31] shadow-sm">
            <span
              className={cn("size-1.5 rounded-full", open ? "bg-emerald-600" : "bg-stone-400")}
            />
            {open ? "Open now" : "Closed"}
          </span>
          {store.is_featured && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#fff0bf] px-2.5 py-1 text-[#714414] shadow-sm">
              <Star className="size-3 fill-current" /> Featured
            </span>
          )}
        </div>
        {distance && (
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">
            <MapPin className="size-3.5" /> {distance}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 flex-1 text-[19px] leading-tight font-bold tracking-tight transition-colors group-hover:text-primary">
              {onSelect && point ? (
                <button
                  type="button"
                  aria-label={`View details for ${store.business_name}`}
                  onClick={() => onSelect(store.id)}
                  className={cn(titleClass, "cursor-pointer")}
                >
                  {store.business_name}
                </button>
              ) : (
                <Link
                  to="/m/$slug"
                  preload={false}
                  params={{ slug: store.slug }}
                  className={titleClass}
                >
                  {store.business_name}
                </Link>
              )}
            </h3>
            <ArrowUpRight
              className="size-5 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </div>
          <p
            className="mt-1 truncate text-[13px] text-muted-foreground"
            title={store.address || undefined}
          >
            {[category, place].filter(Boolean).join(" · ") || "Store"}
          </p>
          {store.brand && (
            <BrandBranchBadge
              className="relative mt-2 align-top"
              brand={store.brand}
              count={brandCount}
              onClick={onSelectBrand}
            />
          )}
        </div>
        {offer && (
          <Link
            to="/offers/$id"
            preload={false}
            params={{ id: String(offer.id) }}
            search={{ t: undefined }}
            className="relative flex min-h-10 items-center gap-2 rounded-[11px] bg-secondary px-3 py-2 text-xs text-secondary-foreground transition-colors hover:bg-accent"
          >
            <TicketPercent className="size-4 shrink-0" />
            <span className="truncate">
              {offer.badge && <strong>{offer.badge} · </strong>}
              {offer.title}
            </span>
            {count > 1 && <span className="ml-auto shrink-0 font-bold">+{count - 1}</span>}
          </Link>
        )}
        {(hours || store.phone || point || (!offer && count > 0)) && (
          <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
            <div className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">
              {hours && (
                <p className="flex items-center gap-1.5">
                  <Clock className="size-3.5 shrink-0" />
                  <span className="truncate">{hours}</span>
                </p>
              )}
              {!offer && count > 0 && (
                <p className="font-semibold text-primary">
                  {count} {count === 1 ? "offer" : "offers"}
                </p>
              )}
              {!hours && (offer || !count) && (
                <span className="font-semibold text-primary">
                  {onSelect && point ? "View details" : "View store"}
                </span>
              )}
            </div>
            {store.phone && (
              <a
                href={`tel:${store.phone}`}
                aria-label={`Call ${store.business_name}`}
                title="Call"
                className={actionClass}
              >
                <Phone className="size-4" />
              </a>
            )}
            {point && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`Directions to ${store.business_name}`}
                title="Directions"
                className={actionClass}
              >
                <Navigation className="size-4" />
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
});
