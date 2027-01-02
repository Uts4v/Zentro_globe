import { appRoutes } from "@/shared/lib/routes";
import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  type ErrorComponentProps,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useMemo, type ReactNode } from "react";
import { AppProvider } from "@/app/provider";
import { ZentroSplashScreen } from "@/shared/components/brand/ZentroSplashScreen";
import { applyManifestLink } from "@/features/pwa/pos-manifest";
import { useAuth } from "@/shared/lib/auth";
import { NotFound } from "@/pages/NotFound";

import appCss from "@/index.css?url";
import { reportLovableError } from "@/shared/lib/lovable-error-reporting";

// ── Error boundary ────────────────────────────────────────────────────────────
function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const err = error as (Error & { status?: number }) | undefined;
  console.error(err);
  const router = useRouter();
  useEffect(() => {
    if (err) reportLovableError(err, { boundary: "tanstack_root_error_component" });
  }, [err]);

  const isAuthError =
    err?.message?.toLowerCase().includes("authenticated") ||
    err?.message?.toLowerCase().includes("token") ||
    err?.status === 401 ||
    err?.status === 403;

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="glass max-w-md rounded-3xl p-8 text-center border border-border bg-card/90 shadow-xl">
        <h1 className="font-display text-2xl font-bold text-foreground">Something spilled</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {err?.message && err.message !== "Failed to fetch"
            ? err.message
            : "An unexpected error occurred. You can retry or head back home."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Try again
          </button>
          {isAuthError ? (
            <Link
              to={appRoutes.merchantAuth}
              className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-background px-5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Log in again
            </Link>
          ) : (
            <Link
              to={appRoutes.home}
              className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-background px-5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Back home
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Route definition ──────────────────────────────────────────────────────────
type RouterContext = {
  queryClient: QueryClient;
  auth?: ReturnType<typeof useAuth>;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Zentro — Order & Loyalty" },
      {
        name: "description",
        content: "Premium coffee ordering with a loyalty card that feels like a keepsake.",
      },
      { property: "og:title", content: "Zentro — Order & Loyalty" },
      {
        property: "og:description",
        content: "Order, earn, redeem. A modern loyalty experience for your favorite cafés.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "theme-color", content: "#FA6A4A" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/apple-touch-icon.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/icons/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/icons/favicon-48x48.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icons/favicon-512x512.png" },
      { rel: "icon", href: "/favicon.ico" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorComponent,
});

// ── Inner root — injects auth into router context ─────────────────────────────
function InnerRoot() {
  const auth = useAuth();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useMemo(() => {
    router.options.context = { ...router.options.context, auth };
  }, [auth, router]);

  // The POS has its own manifest so a till installs as the terminal rather than
  // as the customer app. The server sets that on a full page load; this covers
  // arriving by an in-app link, where no new document is rendered.
  useEffect(() => {
    applyManifestLink(pathname);
  }, [pathname]);

  return <Outlet />;
}

// ── Root component ────────────────────────────────────────────────────────────
function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <AppProvider queryClient={queryClient}>
      <InnerRoot />
    </AppProvider>
  );
}

// ── Shell ─────────────────────────────────────────────────────────────────────
function RootShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // The signed-in home is scoped by MobileShell; the same URL also serves the public landing page.
  const customerUi =
    pathname !== "/" &&
    pathname !== "/offline" &&
    !/^\/(?:merchant|pos|auth\/merchant)(?:\/|$)/.test(pathname);
  // Splash plays once per app session (first open of a tab/launch), never on reload
  // or in-app navigation. An inline script in <head> checks sessionStorage before
  // the first paint:
  // - On fresh open: splash is visible immediately from frame 0 (no home page flash)
  // - On reload: .zentro-splash-seen hides the splash instantly before paint
  return (
    <html lang="en" data-customer-ui={customerUi || undefined} suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var t = localStorage.getItem("zentro-theme");
                var d = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme:dark)").matches);
                if (d) document.documentElement.classList.add("dark");
              } catch(e) {}
              try {
                if (sessionStorage.getItem("zentro-splash-played") === "1") {
                  document.documentElement.classList.add("zentro-splash-seen");
                }
              } catch(e) {}
              try {
                if (
                  location.pathname === "/" &&
                  (localStorage.getItem("dja") || localStorage.getItem("djr"))
                ) {
                  document.documentElement.classList.add("zentro-auth-pending");
                }
              } catch(e) {}
            })();`,
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html.zentro-splash-seen #zentro-splash-root {
                display: none !important;
              }
              html.zentro-auth-pending #zentro-public-landing {
                display: none !important;
              }
              #zentro-auth-boot {
                display: none;
                position: fixed;
                inset: 0;
                z-index: 60;
                align-items: center;
                justify-content: center;
                background: var(--background, #f8faf9);
              }
              html.zentro-auth-pending #zentro-auth-boot {
                display: flex;
              }
              .zentro-auth-boot-spinner {
                width: 32px;
                height: 32px;
                border-radius: 9999px;
                border: 3px solid var(--border, #dbe5df);
                border-top-color: var(--primary, #166534);
                animation: zentro-auth-spin 700ms linear infinite;
              }
              @keyframes zentro-auth-spin {
                to { transform: rotate(360deg); }
              }
              @media (prefers-reduced-motion: reduce) {
                .zentro-auth-boot-spinner { animation-duration: 1600ms; }
              }
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <ZentroSplashScreen />
        <div id="zentro-auth-boot" role="status" aria-label="Loading your account">
          <span className="zentro-auth-boot-spinner" aria-hidden="true" />
        </div>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
