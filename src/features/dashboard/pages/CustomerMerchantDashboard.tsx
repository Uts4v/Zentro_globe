import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { useEffect, useState } from "react";
import {
  Building2,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Utensils,
} from "lucide-react";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { customerApi } from "@/features/customer-management/api/customer";
import { type MerchantProfile, type CustomerMerchantWallet } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { useStore } from "@/shared/lib/store";
import { MobileShell } from "@/shared/components/MobileShell";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { formatDistance, haversineKm, toLatLng } from "@/features/store-locator/lib/geo";

import { useMerchantTheme } from "@/shared/lib/merchant-theme";
import { MerchantMembershipSummary } from "../components/MerchantMembershipSummary";
import { MerchantDashboardActions } from "../components/MerchantDashboardActions";
import { useQuery } from "@tanstack/react-query";
import { offersApi } from "@/features/offers/api/offers";
import { useClaimOffer } from "@/features/offers/hooks/useOffers";
import { OfferCard } from "@/features/offers/components/OfferCard";
import { VoucherModal } from "@/features/offers/components/VoucherModal";
import type { OfferClaim, PublicOffer } from "@/features/offers/api/offers";

const routeApi = getRouteApi("/customer/merchant/$slug");
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function CustomerMerchantDashboard() {
  const { add } = useStore();
  const { slug } = routeApi.useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { setSelectedMerchant, activeTable, setActiveTable } = useStore();
  const { setThemeColor } = useMerchantTheme();

  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [wallet, setWallet] = useState<CustomerMerchantWallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openClaim, setOpenClaim] = useState<OfferClaim | null>(null);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const { claim, pendingId } = useClaimOffer(`/customer/merchant/${slug}`);

  const redirectTarget = `/customer/merchant/${slug}`;

  // Resolve merchant by slug (backend verifies existence)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    merchantApi
      .bySlug(slug)
      .then((m) => {
        if (!cancelled) setMerchant(m);
      })
      .catch(() => {
        if (!cancelled) setError("We couldn't find that store. Check the link and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Apply merchant theme color globally while on this page
  useEffect(() => {
    if (merchant?.store_theme_color) {
      setThemeColor(merchant.store_theme_color);
      const root = document.documentElement;
      root.style.setProperty("--merchant-color", merchant.store_theme_color);
      const alpha = (a: number) => {
        const r = parseInt(merchant.store_theme_color!.slice(1, 3), 16);
        const g = parseInt(merchant.store_theme_color!.slice(3, 5), 16);
        const b = parseInt(merchant.store_theme_color!.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      };
      root.style.setProperty("--merchant-light", alpha(0.1));
      root.style.setProperty("--merchant-mid", alpha(0.2));
      return () => {
        setThemeColor("");
        root.style.removeProperty("--merchant-color");
        root.style.removeProperty("--merchant-light");
        root.style.removeProperty("--merchant-mid");
      };
    }
  }, [merchant?.store_theme_color, setThemeColor]);

  // Logged-in customer → join merchant + load wallet
  useEffect(() => {
    if (authLoading || loading || !merchant || !user || user.role !== "customer") return;

    let cancelled = false;
    setJoining(true);

    customerApi
      .joinMerchant(slug)
      .then(({ wallet: w }) => {
        if (cancelled) return;
        setSelectedMerchant(String(merchant.id));
        setWallet(w);
      })
      .catch(() => {
        if (!cancelled) setError("Could not link you to this store. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setJoining(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, loading, merchant, user, slug, setSelectedMerchant]);

  const offersQuery = useQuery({
    queryKey: ["offers", "merchant-public", merchant?.id],
    queryFn: () => offersApi.list({ merchant: merchant!.id, limit: 6 }),
    enabled: !!merchant?.id,
    staleTime: 60_000,
  });
  const merchantOffers = offersQuery.data?.results ?? [];

  if (loading || authLoading || joining || (user?.role === "customer" && !wallet && !error)) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          {merchant ? `Opening ${merchant.business_name}…` : "Loading…"}
        </p>
      </div>
    );
  }

  if (error || !merchant) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-4xl">🔍</p>
        <p className="text-sm text-muted-foreground">{error ?? "Store not found."}</p>
        <Link
          to="/"
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          Back to home
        </Link>
      </div>
    );
  }

  const tier = wallet?.tier_level ?? "bronze";
  const points = wallet?.points_balance ?? 0;
  const streak = wallet?.streak_days ?? 0;
  async function onGetOffer(offer: PublicOffer) {
    if (!user) {
      navigate({ to: "/auth/login", search: { redirect: redirectTarget } });
      return;
    }
    const result = await claim(offer);
    if (result) setOpenClaim(result.claim);
  }

  const isOpenNow = merchant.is_open_now ?? merchant.is_open;
  const photos = merchant.photos ?? [];
  const coverUrl = merchant.cover_url || merchant.banner_url || merchant.logo_url || "";
  const storePoint = toLatLng(merchant.latitude, merchant.longitude);
  const directionsUrl = storePoint
    ? `https://www.google.com/maps/dir/?api=1&destination=${storePoint.lat},${storePoint.lng}`
    : null;

  function locateDistance() {
    if (!storePoint || typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDistanceKm(
          haversineKm({ lat: pos.coords.latitude, lng: pos.coords.longitude }, storePoint),
        );
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 10_000 },
    );
  }

  return (
    <MobileShell>
      <div className="px-5 pt-6">
        <Link to="/" className="inline-flex items-center text-foreground" aria-label="Zentro home">
          <ZentroLogo className="h-6 w-auto" title="" />
        </Link>

        <section className="mt-6 overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
          <div className="relative h-52 w-full sm:h-64">
            {coverUrl ? (
              <img src={coverUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div
                className="grid h-full w-full place-items-center text-5xl text-primary-foreground"
                style={{ backgroundColor: merchant.store_theme_color || "var(--ink)" }}
              >
                ☕
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <span
              className={`absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur ${
                isOpenNow
                  ? "bg-emerald-50/95 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300"
                  : "bg-white/90 text-muted-foreground dark:bg-black/60"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isOpenNow ? "bg-emerald-500" : "bg-muted-foreground"}`}
              />
              {isOpenNow ? "Open now" : "Closed now"}
            </span>
            <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 sm:p-5">
              <div
                className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white/70 bg-primary text-2xl font-bold text-primary-foreground shadow-soft"
                style={{
                  backgroundColor: merchant.store_theme_color || "var(--ink)",
                }}
              >
                {merchant.logo_url ? (
                  <img src={merchant.logo_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  merchant.business_name.charAt(0)
                )}
              </div>
              <div className="min-w-0 text-white">
                <p className="text-[11px] uppercase tracking-[0.2em] text-white/80">
                  {merchant.primary_category_detail?.name ||
                    merchant.business_type?.replace(/_/g, " ") ||
                    "Store"}
                </p>
                <h1 className="truncate font-display text-3xl leading-tight text-white sm:text-4xl">
                  {merchant.business_name}
                </h1>
              </div>
            </div>
          </div>

          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              {merchant.address && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0" /> {merchant.address}
                </span>
              )}
              {merchant.today_hours && (
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0" />
                  {merchant.today_hours.closed
                    ? "Closed today"
                    : `${merchant.today_hours.open} – ${merchant.today_hours.close}`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {distanceKm != null ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-xs font-medium text-foreground">
                  <Navigation className="h-3.5 w-3.5" /> {formatDistance(distanceKm)} away
                </span>
              ) : (
                storePoint && (
                  <button
                    type="button"
                    onClick={locateDistance}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-mist"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Distance from me
                  </button>
                )
              )}
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  Directions
                </a>
              )}
              {merchant.phone && (
                <a
                  href={`tel:${merchant.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-mist"
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </a>
              )}
            </div>

            {merchant.description && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {merchant.description}
              </p>
            )}

            {merchant.brand && (
              <Link
                to="/b/$brandSlug"
                params={{ brandSlug: merchant.brand.slug }}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-ink/30"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center overflow-hidden rounded-full bg-mist">
                  {merchant.brand.logo_url ? (
                    <img
                      src={merchant.brand.logo_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2 className="h-3 w-3" aria-hidden="true" />
                  )}
                </span>
                <span>
                  Part of <strong>{merchant.brand.name}</strong>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>

        {photos.length > 0 && (
          <section className="mt-6 space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Gallery
                </p>
                <h2 className="font-display text-2xl text-foreground">Inside the store</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {photos.length} photo{photos.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {photos.slice(0, 6).map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setPhotoIndex(index)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-mist"
                  aria-label={photo.caption || `View store photo ${index + 1}`}
                >
                  <img
                    src={photo.image_url}
                    alt={photo.caption || ""}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                  {photo.caption && (
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-6 text-left text-[11px] font-medium text-white">
                      {photo.caption}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Table context banner */}
        {activeTable && activeTable.merchantSlug === slug && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-blue-50 border border-blue-100 p-4 dark:border-blue-900/40 dark:bg-blue-950/30">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/50">
              <Utensils className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
                Dine-in · {activeTable.tableName}
              </p>
              <p className="text-xs text-blue-500 dark:text-blue-400">
                Table active · Orders placed here go to kitchen
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/m/$slug/table/$token"
                params={{ slug, token: activeTable.tableToken }}
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-transform active:scale-95"
              >
                Menu
              </Link>
              <button
                onClick={() => setActiveTable(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Merchant-scoped loyalty card */}
        <MerchantMembershipSummary
          merchant={merchant}
          points={points}
          tier={tier}
          streak={streak}
          wallet={wallet}
        />

        {/* Quick actions — all scoped to this merchant via selectedMerchantId */}
        <MerchantDashboardActions activeTable={activeTable} slug={slug} merchant={merchant} />

        {merchant.opening_hours && merchant.opening_hours.length > 0 && (
          <section className="mt-6 rounded-3xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <h2 className="font-display text-2xl text-foreground">Opening hours</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  isOpenNow
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                    : "bg-mist text-muted-foreground"
                }`}
              >
                {isOpenNow ? "Open now" : "Closed now"}
              </span>
            </div>
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {DAY_SHORT.map((label, day) => {
                const entry = merchant.opening_hours?.find((h) => h.day === day);
                const isToday = new Date().getDay() === (day + 1) % 7;
                return (
                  <div
                    key={label}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                      isToday ? "bg-mist font-semibold text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <span>
                      {label}
                      {isToday && (
                        <span className="ml-1.5 text-[10px] uppercase text-ember">Today</span>
                      )}
                    </span>
                    <span>
                      {!entry || entry.closed ? "Closed" : `${entry.open} – ${entry.close}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="mt-6 space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Active offers
              </p>
              <h2 className="font-display text-2xl text-foreground">Deals at this store</h2>
            </div>
            <Link
              to="/offers"
              search={{}}
              className="text-sm font-medium text-ember underline-offset-4 hover:underline"
            >
              All offers
            </Link>
          </div>
          {merchantOffers.length > 0 ? (
            <div className="grid gap-3">
              {merchantOffers.map((offer) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  onGet={() => void onGetOffer(offer)}
                  busy={pendingId === offer.id}
                />
              ))}
            </div>
          ) : (
            <div className="glass rounded-3xl p-5 text-sm text-muted-foreground">
              No active public offers right now.
            </div>
          )}
        </section>
      </div>
      <Dialog
        open={photoIndex !== null}
        onOpenChange={(open) => {
          if (!open) setPhotoIndex(null);
        }}
      >
        <DialogContent className="max-w-2xl p-2 sm:p-3">
          <DialogTitle className="sr-only">Store photos</DialogTitle>
          {photoIndex !== null && photos[photoIndex] && (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-xl bg-black">
                <img
                  src={photos[photoIndex].image_url}
                  alt={photos[photoIndex].caption || ""}
                  className="max-h-[70vh] w-full object-contain"
                />
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((photoIndex - 1 + photos.length) % photos.length)
                      }
                      aria-label="Previous photo"
                      className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg text-white hover:bg-black/75"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoIndex((photoIndex + 1) % photos.length)}
                      aria-label="Next photo"
                      className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg text-white hover:bg-black/75"
                    >
                      ›
                    </button>
                  </>
                )}
              </div>
              {(photos[photoIndex].caption || photos.length > 1) && (
                <div className="flex items-center justify-between gap-3 px-1 pb-1">
                  <p className="text-sm text-muted-foreground">
                    {photos[photoIndex].caption || "Store photo"}
                  </p>
                  {photos.length > 1 && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {photoIndex + 1} / {photos.length}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {openClaim && <VoucherModal claim={openClaim} onClose={() => setOpenClaim(null)} />}
    </MobileShell>
  );
}
