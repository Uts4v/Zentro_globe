import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { appRoutes } from "@/shared/lib/routes";
import { tokenStore } from "@/shared/lib/django-api-base";
import { useAuth } from "@/shared/lib/auth";
import { PublicLandingScreen } from "@/features/dashboard/components/PublicLandingScreen";

const CustomerDashboard = lazy(() =>
  import("./CustomerDashboard").then((module) => ({ default: module.CustomerDashboard })),
);

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function DashboardLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <span className="sr-only">Loading your dashboard</span>
    </div>
  );
}

export function HomePage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [hydrated, setHydrated] = useState(false);

  useIsomorphicLayoutEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!loading && user?.role === "merchant") {
      void navigate({ to: appRoutes.merchant, replace: true });
    }
  }, [loading, user?.role, navigate]);

  if (!hydrated) {
    return <PublicLandingScreen />;
  }

  const hasToken = typeof window !== "undefined" && Boolean(tokenStore.getAccess());

  if ((loading && hasToken) || user?.role === "merchant") {
    return <DashboardLoading />;
  }

  if (!user) {
    return <PublicLandingScreen />;
  }

  return (
    <Suspense fallback={<DashboardLoading />}>
      <CustomerDashboard />
    </Suspense>
  );
}
