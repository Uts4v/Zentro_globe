import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { useEffect, useState } from "react";
import { Loader2, MapPin, Utensils } from "lucide-react";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { customerApi } from "@/features/customer-management/api/customer";
import {
  type MerchantProfile,
  type CustomerMerchantWallet,
} from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { useStore } from "@/shared/lib/store";
import { MobileShell } from "@/shared/components/MobileShell";

import { useMerchantTheme } from "@/shared/lib/merchant-theme";
import { MerchantMembershipSummary } from "../components/MerchantMembershipSummary";
import { MerchantDashboardActions } from "../components/MerchantDashboardActions";

const routeApi = getRouteApi("/customer/merchant/$slug");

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

  return (
    <MobileShell>
      <div className="px-5 pt-6">
        <Link to="/" className="inline-flex items-center text-foreground" aria-label="Zentro home">
          <ZentroLogo className="h-6 w-auto" title="" />
        </Link>

        <div className="mt-8">
          <div
            className="grid h-14 w-14 place-items-center rounded-2xl text-2xl text-primary-foreground shadow-soft"
            style={{
              backgroundColor: merchant.store_theme_color || "var(--ink)",
              ...(merchant.logo_url
                ? {
                    backgroundImage: `url(${merchant.logo_url})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : {}),
            }}
          >
            {!merchant.logo_url && "☕"}
          </div>
          <p className="mt-4 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            {merchant.is_open ? "Your store" : "Currently closed"}
          </p>
          <h1 className="font-display mt-1 text-4xl leading-tight text-foreground">
            {merchant.business_name}
          </h1>
          {merchant.address && (
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" /> {merchant.address}
            </p>
          )}
        </div>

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

        {merchant.description && (
          <p className="mt-6 text-sm text-muted-foreground">{merchant.description}</p>
        )}
      </div>
    </MobileShell>
  );
}
