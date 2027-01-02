import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Drawer } from "vaul";
import { ArrowRight, Clock, ExternalLink, MapPin, Phone, Tag, X } from "lucide-react";
import { BrandBranchBadge } from "@/features/brands/components/BrandBranchBadge";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { formatDistance } from "../lib/geo";
import { storeHoursLabel, storePlace } from "../lib/discover";
import type { DiscoveryItem } from "./CafeDirectoryCards";

function StoreSheetBody({
  store,
  brandCount,
  onClose,
  onViewStore,
  onSelectBrand,
  title,
  description,
}: {
  store: DiscoveryItem;
  brandCount?: number;
  onClose: () => void;
  onViewStore: (slug: string) => void;
  onSelectBrand?: (slug: string) => void;
  title: ReactNode;
  description: ReactNode;
}) {
  const open = store.is_open_now ?? store.is_open;
  const hours = storeHoursLabel(store);
  const distance = formatDistance(store.distance_km);
  const topOffers = store.top_offers ?? [];
  const offerCount = store.active_offers_count ?? 0;
  const directionsHref =
    store.latitude && store.longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`
      : null;

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Store details
          </p>
          <div className="mt-0.5">{title}</div>
          <div>{description}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close store details"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-mist hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {store.brand && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <BrandBranchBadge brand={store.brand} count={brandCount} onClick={onSelectBrand} />
        </div>
      )}

      <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
        {store.address && (
          <p className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{store.address}</span>
          </p>
        )}
        {hours && (
          <p className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{hours}</span>
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onViewStore(store.slug)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink-contrast px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-ink-contrast/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          View store <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        {directionsHref && (
          <a
            href={directionsHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Directions <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
        {store.phone && (
          <a
            href={`tel:${store.phone}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> Call
          </a>
        )}
      </div>

      {topOffers.length > 0 ? (
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Tag className="h-3.5 w-3.5 text-ember" aria-hidden="true" /> Offers
            </p>
            {offerCount > 0 && (
              <span className="text-[11px] text-muted-foreground">
                {offerCount} active offer{offerCount === 1 ? "" : "s"}
              </span>
            )}
          </div>
          {topOffers.slice(0, 2).map((offer) => (
            <Link
              key={offer.id}
              to="/offers/$id"
              params={{ id: String(offer.id) }}
              search={{ t: undefined }}
              className="block rounded-xl border border-ember/15 bg-ember/5 px-3 py-2 transition-colors hover:bg-ember/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ember">
                {offer.badge}
              </span>
              <span className="mt-0.5 block truncate text-sm font-medium text-foreground">
                {offer.title}
              </span>
            </Link>
          ))}
        </div>
      ) : offerCount > 0 ? (
        <p className="mt-4 flex items-center gap-1.5 rounded-xl border border-ember/15 bg-ember/5 px-3 py-2 text-xs font-medium text-foreground">
          <Tag className="h-3.5 w-3.5 text-ember" aria-hidden="true" />
          {offerCount} active offer{offerCount === 1 ? "" : "s"} in store
        </p>
      ) : null}
    </div>
  );
}

export function MapStoreSheet({
  store,
  onClose,
  onViewStore,
  onSelectBrand,
  brandCount,
}: {
  store: DiscoveryItem | null;
  onClose: () => void;
  onViewStore: (slug: string) => void;
  onSelectBrand?: (slug: string) => void;
  brandCount?: number;
}) {
  const isMobile = useIsMobile();
  const [lastStore, setLastStore] = useState<DiscoveryItem | null>(store);
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const storeId = store?.id;

  useEffect(() => {
    if (store) setLastStore(store);
  }, [store]);

  useEffect(() => {
    const open = storeId != null;
    if (open && !wasOpenRef.current) {
      const active = document.activeElement;
      previousFocusRef.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : document.querySelector<HTMLElement>(
              '.discovery-map .maplibregl-marker button[aria-pressed="true"]',
            );
    }
    if (!open && wasOpenRef.current) {
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      if (previous?.isConnected) {
        requestAnimationFrame(() => previous.focus({ preventScroll: true }));
      }
    }
    wasOpenRef.current = open;
  }, [storeId]);

  useEffect(() => {
    if (storeId == null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [storeId, onClose]);

  useEffect(() => {
    if (storeId == null) return;
    const frame = requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [storeId]);

  const shown = store ?? lastStore;
  if (!shown) return null;

  const open = storeId != null;
  const distance = formatDistance(shown.distance_km);
  const place = storePlace(shown);
  const metaText = [
    (shown.is_open_now ?? shown.is_open) ? "Open now" : "Closed",
    distance ? `${distance} away` : null,
    place || null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (!open && !isMobile) return null;

  if (isMobile) {
    return (
      <Drawer.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
        modal={false}
        snapPoints={[0.5, 0.9]}
        autoFocus={false}
      >
        <Drawer.Portal>
          <Drawer.Content className="discovery-sheet fixed inset-x-0 bottom-0 z-50 flex h-dvh max-h-dvh flex-col rounded-t-[28px] border border-border bg-card text-card-foreground shadow-2xl outline-none">
            <div className="mx-auto flex w-full shrink-0 justify-center pb-1 pt-2">
              <Drawer.Handle
                style={{
                  background: "color-mix(in oklab, var(--muted-foreground) 35%, transparent)",
                  width: "2.5rem",
                  height: "0.375rem",
                  margin: 0,
                  borderRadius: "9999px",
                }}
              />
            </div>
            <div
              ref={panelRef}
              tabIndex={-1}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1 outline-none"
            >
              <StoreSheetBody
                store={shown}
                brandCount={brandCount}
                onClose={onClose}
                onViewStore={onViewStore}
                onSelectBrand={onSelectBrand}
                title={
                  <Drawer.Title className="font-display text-2xl leading-tight text-foreground">
                    {shown.business_name}
                  </Drawer.Title>
                }
                description={
                  <Drawer.Description className="mt-1 text-xs text-muted-foreground">
                    {metaText}
                  </Drawer.Description>
                }
              />
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      className="absolute inset-x-4 bottom-4 z-30 mx-auto max-h-[calc(100%-2rem)] w-auto max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card/95 p-4 text-card-foreground shadow-2xl outline-none backdrop-blur sm:p-5"
    >
      <StoreSheetBody
        store={shown}
        brandCount={brandCount}
        onClose={onClose}
        onViewStore={onViewStore}
        onSelectBrand={onSelectBrand}
        title={
          <h2 id={titleId} className="font-display text-2xl leading-tight text-foreground">
            {shown.business_name}
          </h2>
        }
        description={
          <p id={descriptionId} className="mt-1 text-xs text-muted-foreground">
            {metaText}
          </p>
        }
      />
    </div>
  );
}
