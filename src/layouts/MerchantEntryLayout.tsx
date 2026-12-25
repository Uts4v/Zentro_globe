import {
  getRouteApi,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ArrowRight, Building2, ChevronRight, MapPin } from "lucide-react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { type MerchantProfile } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { offersApi } from "@/features/offers/api/offers";

const routeApi = getRouteApi("/m/$slug");

export function MerchantEntryLayout() {
  const { slug } = routeApi.useParams();
  const routerState = useRouterState();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const offersQuery = useQuery({ queryKey: ["offers","merchant-public",merchant?.id], queryFn: () => offersApi.list({ merchant: merchant!.id, limit: 4 }), enabled: !!merchant?.id, staleTime: 60_000 });
  const merchantOffers = offersQuery.data?.results ?? [];

  // Check if a child route is matched (e.g. /m/$slug/table/$token)
  const hasChildRoute = routerState.location.pathname.includes(`/m/${slug}/`);

  // Fetch merchant by slug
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

  // Redirect based on role (only for bare /m/$slug, not child routes)
  useEffect(() => {
    if (hasChildRoute || authLoading || loading || !merchant) return;

    if (user?.role === "merchant") {
      navigate({ to: "/merchant/store" as any, replace: true });
      return;
    }

    if (user?.role === "customer") {
      navigate({ to: "/customer/merchant/$slug", params: { slug }, replace: true });
      return;
    }
  }, [hasChildRoute, authLoading, loading, merchant, user, slug, navigate]);

  // If a child route is active, just render the child
  if (hasChildRoute) {
    return <Outlet />;
  }

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading || authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────────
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

  // ── Redirect spinner — shown while navigate() fires ───────────────────────
  if (user?.role === "customer" || user?.role === "merchant") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          {user.role === "merchant"
            ? "Opening your dashboard…"
            : `Opening ${merchant.business_name}…`}
        </p>
      </div>
    );
  }

  // ── Guest landing — not logged in (bare /m/$slug without table) ───────────
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-10">
      <Link to="/" className="inline-flex items-center text-foreground" aria-label="Zentro home">
        <ZentroLogo className="h-7 w-auto" title="" />
      </Link>

      <div className="mt-12">
        <div
          className="grid h-16 w-16 place-items-center rounded-3xl text-3xl text-primary-foreground shadow-soft"
          style={{
            backgroundColor: merchant.store_theme_color || undefined,
            ...(merchant.logo_url
              ? {
                  backgroundImage: `url(${merchant.logo_url})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : !merchant.store_theme_color
                ? { backgroundColor: "var(--ink)" }
                : {}),
          }}
        >
          {!merchant.logo_url && "☕"}
        </div>

        <p className="mt-6 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          {merchant.is_open ? "Now open" : "Currently closed"}
        </p>
        <h1 className="font-display mt-2 text-5xl leading-[1.05] text-foreground">
          {merchant.business_name}
        </h1>
        {merchant.address && (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" /> {merchant.address}
          </p>
        )}
        {merchant.description && (
          <p className="mt-2 text-sm text-muted-foreground">{merchant.description}</p>
        )}
        {merchant.brand && (
          <Link
            to="/b/$brandSlug"
            params={{ brandSlug: merchant.brand.slug }}
            className="mt-5 inline-flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2 shadow-soft transition-colors hover:border-ink/25"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-xl bg-mist text-foreground">
              {merchant.brand.logo_url ? (
                <img src={merchant.brand.logo_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <Building2 className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Part of
              </span>
              <span className="block truncate text-sm font-semibold text-foreground">
                {merchant.brand.name}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        )}
      </div>

      {merchantOffers.length > 0 && (
        <div className="mt-8 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Active offers</p>
          <div className="space-y-3">
            {merchantOffers.map((offer) => (
              <Link key={offer.id} to="/offers/$id" params={{ id: String(offer.id) }} search={{ t: undefined }} className="glass block rounded-2xl p-4">
                <p className="text-xs font-semibold text-ember">{offer.badge}</p>
                <p className="mt-1 font-medium text-foreground">{offer.title}</p>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{offer.summary}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 glass-strong rounded-3xl p-6">
        <p className="font-display text-2xl text-foreground">Join to start earning</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign up or sign in to order, collect points, and track your punch card at{" "}
          {merchant.business_name}.
        </p>
        <Link
          to="/auth"
          search={{ redirect: `/customer/merchant/${slug}` }}
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-primary-foreground"
          style={{ backgroundColor: merchant.store_theme_color || "var(--ink)" }}
        >
          Sign up / Sign in <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
