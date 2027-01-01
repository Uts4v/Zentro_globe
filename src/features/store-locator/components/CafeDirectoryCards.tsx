import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock, MapPin, Phone, Tag } from "lucide-react";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { BrandBranchBadge } from "@/features/brands/components/BrandBranchBadge";
import { formatDistance } from "@/features/store-locator/lib/geo";
import { categoryIcon } from "@/features/offers/lib/categories";

export type DiscoveryItem = MerchantDiscoveryItem;

export function isStoreOpen(
  store: Pick<MerchantDiscoveryItem, "is_open" | "is_open_now">,
): boolean {
  return store.is_open_now ?? store.is_open;
}

export function storeHoursLabel(store: Pick<MerchantDiscoveryItem, "today_hours">): string | null {
  const today = store.today_hours;
  if (!today) return null;
  if (today.closed) return "Closed today";
  return `${today.open} – ${today.close}`;
}

export function storePlace(store: Pick<MerchantDiscoveryItem, "area" | "city">): string {
  return [store.area, store.city].filter(Boolean).join(", ");
}

export function StoreCover({
  store,
  className = "",
  eager = false,
}: {
  store: DiscoveryItem;
  className?: string;
  eager?: boolean;
}) {
  const src = store.cover_url || store.banner_url || store.logo_url;
  if (src) {
    return (
      <img
        src={src}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={`bg-mist object-cover ${className}`}
      />
    );
  }
  const Icon = categoryIcon(store.primary_category_detail?.slug ?? null);
  return (
    <div
      className={`grid place-items-center bg-mist text-muted-foreground ${className}`}
      aria-hidden="true"
    >
      <Icon className="h-9 w-9" strokeWidth={1.5} />
    </div>
  );
}

function OpenBadge({ store }: { store: DiscoveryItem }) {
  const open = isStoreOpen(store);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur ${
        open
          ? "bg-emerald-50/95 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300"
          : "bg-white/90 text-muted-foreground dark:bg-black/60"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${open ? "bg-emerald-500" : "bg-muted-foreground"}`}
      />
      {open ? "Open now" : "Closed"}
    </span>
  );
}

function OfferCount({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ember px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
      <Tag className="h-3 w-3" /> {count} offer{count === 1 ? "" : "s"}
    </span>
  );
}

function DirectionsLink({ store, className }: { store: DiscoveryItem; className: string }) {
  if (!store.latitude || !store.longitude) return null;
  return (
    <a
      href={`https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={className}
    >
      Directions
    </a>
  );
}

export function FeaturedCard({
  store,
  onOpen,
  brandCount,
  onSelectBrand,
}: {
  store: DiscoveryItem;
  onOpen?: () => void;
  brandCount?: number;
  onSelectBrand?: (slug: string) => void;
}) {
  const topOffer = store.top_offers?.[0];
  const distance = formatDistance(store.distance_km);
  const category = store.primary_category_detail?.name || store.business_type?.replace(/_/g, " ");
  const place = storePlace(store);

  return (
    <article className="group relative overflow-hidden rounded-[28px] border border-border bg-card shadow-[0_10px_32px_rgba(23,42,43,0.08)]">
      <div className="relative h-56 w-full overflow-hidden sm:h-64 lg:h-72">
        <StoreCover
          store={store}
          className="h-full w-full transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
          {store.is_featured && (
            <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-amber-950 shadow-sm">
              Featured
            </span>
          )}
          <OpenBadge store={store} />
        </div>
        <div className="absolute right-4 top-4">
          <OfferCount count={store.active_offers_count} />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              {store.brand && (
                <BrandBranchBadge
                  brand={store.brand}
                  count={brandCount}
                  onClick={onSelectBrand}
                  tone="onImage"
                  className="mb-2"
                />
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/80">
                {category && <span>{category}</span>}
                {place && <span>· {place}</span>}
                {distance && <span>· {distance} away</span>}
              </div>
              <h2 className="mt-1 font-display text-3xl leading-tight text-white sm:text-4xl">
                {store.business_name}
              </h2>
              {store.description && (
                <p className="mt-1.5 line-clamp-2 max-w-xl text-sm text-white/85">
                  {store.description}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {onOpen ? (
                <button
                  type="button"
                  onClick={onOpen}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-foreground shadow-sm transition-transform active:scale-95"
                >
                  Visit store <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  to="/m/$slug"
                  params={{ slug: store.slug }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-foreground shadow-sm transition-transform active:scale-95"
                >
                  Visit store <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              {topOffer && (
                <Link
                  to="/offers/$id"
                  params={{ id: String(topOffer.id) }}
                  search={{ t: undefined }}
                  className="inline-flex h-10 items-center rounded-full border border-white/40 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
                >
                  {topOffer.badge || "View offer"}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      {topOffer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
          <p className="min-w-0 truncate text-sm text-foreground">
            <span className="font-semibold text-ember">{topOffer.badge}</span>{" "}
            <span className="text-muted-foreground">·</span> {topOffer.title}
          </p>
          <Link
            to="/offers/$id"
            params={{ id: String(topOffer.id) }}
            search={{ t: undefined }}
            className="shrink-0 text-xs font-semibold text-ember underline-offset-4 hover:underline"
          >
            View offer
          </Link>
        </div>
      )}
    </article>
  );
}

export function CafeGridCard({
  store,
  rank,
  highlighted = false,
  onOpen,
  onHighlight,
  brandCount,
  onSelectBrand,
  actionLabel = "View store",
}: {
  store: DiscoveryItem;
  rank?: number;
  highlighted?: boolean;
  onOpen?: () => void;
  onHighlight?: (on: boolean) => void;
  brandCount?: number;
  onSelectBrand?: (slug: string) => void;
  actionLabel?: string;
}) {
  const topOffer = store.top_offers?.[0];
  const distance = formatDistance(store.distance_km);
  const place = storePlace(store);
  const category = store.primary_category_detail?.name || store.business_type?.replace(/_/g, " ");
  const hours = storeHoursLabel(store);
  const open = isStoreOpen(store);

  const body = (
    <>
      <div className="relative h-36 w-full overflow-hidden">
        <StoreCover
          store={store}
          className="h-full w-full transition-transform duration-300 motion-safe:group-hover:scale-[1.04]"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {typeof rank === "number" && (
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-ink-contrast/85 px-1.5 text-[11px] font-semibold text-primary-foreground backdrop-blur">
              {rank}
            </span>
          )}
          <OpenBadge store={store} />
        </div>
        <div className="absolute right-3 top-3">
          <OfferCount count={store.active_offers_count} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl leading-tight text-foreground transition-colors group-hover:text-ember">
              {store.business_name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[category, place].filter(Boolean).join(" · ") || "Store"}
            </p>
          </div>
          {distance && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mist px-2 py-1 text-[11px] font-medium text-muted-foreground">
              <MapPin className="h-3 w-3" /> {distance}
            </span>
          )}
        </div>

        {store.brand && (
          <div className="mt-2 flex">
            <BrandBranchBadge
              brand={store.brand}
              count={brandCount}
              onClick={onOpen ? onSelectBrand : undefined}
            />
          </div>
        )}

        {store.address && (
          <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">{store.address}</p>
        )}
        {hours && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" />
            {open ? "Open today" : "Closed today"} · {hours}
          </p>
        )}

        {topOffer ? (
          <div className="mt-3 rounded-xl border border-ember/15 bg-ember/5 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ember">
              {topOffer.badge}
            </p>
            <p className="mt-0.5 line-clamp-1 text-sm font-medium text-foreground">
              {topOffer.title}
            </p>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            {store.phone && (
              <a
                href={`tel:${store.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Phone className="h-3 w-3" /> Call
              </a>
            )}
            <DirectionsLink
              store={store}
              className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-mist hover:text-foreground"
            />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground group-hover:text-ember">
            {actionLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  );

  const className = `group flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:shadow-soft ${
    highlighted ? "ring-2 ring-ember/40 shadow-soft" : ""
  }`;

  if (onOpen) {
    return (
      <div
        role="link"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        onMouseEnter={() => onHighlight?.(true)}
        onMouseLeave={() => onHighlight?.(false)}
        className={className}
      >
        {body}
      </div>
    );
  }

  return (
    <Link
      to="/m/$slug"
      params={{ slug: store.slug }}
      onMouseEnter={() => onHighlight?.(true)}
      onMouseLeave={() => onHighlight?.(false)}
      className={className}
    >
      {body}
    </Link>
  );
}
