import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/shared/lib/auth";
import { refreshMerchantNotificationSound } from "@/shared/lib/notification-sound";
import {
  LayoutDashboard,
  TicketPercent,
  ScanLine,
  ShoppingBag,
  UtensilsCrossed,
  Trophy,
  BarChart3,
  Store,
  Menu,
  ChevronRight,
  Sparkles,
  QrCode,
  Monitor,
  ChefHat,
  Bot,
  Users,
  FileText,
  Settings,
  FileType,
  Package,
  UsersRound,
  Wallet,
  Building2,
  CreditCard,
} from "lucide-react";
import { NoAccess, useAccess, type Perm } from "@/features/team/access";
import {
  SubscriptionStatusBanner,
  TrialCountdownPill,
} from "@/features/subscriptions/components/SubscriptionStatusBanner";
import { StaffBanner, StartStaffModeButton } from "@/features/team/components/StaffMode";
import { MerchantNav } from "@/layouts/components/merchant-nav";
import { ThemeCycleButton } from "@/shared/components/ThemeCycleButton";
import { ChatWidget } from "@/features/ai/components/ChatWidget";
import MerchantNotificationBell from "@/features/notifications/components/MerchantNotificationBell";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/components/ui/sheet";

// `perm` is what an employee's role needs to see the page (any one of them).
// The owner (Admin) sees everything; the server enforces the same rules.
const INVENTORY_PERMS = [
  "inventory.view",
  "inventory.count",
  "inventory.receive",
  "inventory.transfer",
  "inventory.waste",
  "inventory.adjust",
  "inventory.manage",
];
const navItems: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  section: string;
  perm: Perm;
  disabled?: boolean;
  ownerOnly?: boolean;
}[] = [
  {
    to: "/merchant/",
    label: "Overview",
    icon: LayoutDashboard,
    section: "Main",
    perm: "reports.view",
  },
  {
    to: "/merchant/analytics",
    label: "Analytics",
    icon: BarChart3,
    section: "Reports & accounts",
    perm: "reports.view",
  },
  {
    to: "/merchant/reports",
    label: "Reports",
    icon: FileText,
    section: "Reports & accounts",
    perm: "reports.view",
  },
  {
    to: "/merchant/accounts",
    label: "Accounts",
    icon: Wallet,
    section: "Reports & accounts",
    perm: "accounts.view",
  },
  {
    to: "/merchant/orders",
    label: "Orders",
    icon: ShoppingBag,
    section: "Main",
    perm: ["orders.create", "pos.access"],
  },
  {
    to: "/merchant/inventory",
    label: "Inventory",
    icon: Package,
    section: "Main",
    perm: INVENTORY_PERMS,
  },
  {
    to: "/merchant/preparation",
    label: "Preparation",
    icon: ChefHat,
    section: "Store tools",
    perm: "kds.access",
  },
  {
    to: "/merchant/tables",
    label: "Tables & Areas",
    icon: QrCode,
    section: "Store tools",
    perm: ["tables.view", "tables.manage"],
  },
  { to: "/pos", label: "POS Terminal", icon: Monitor, section: "Main", perm: "pos.access" },
  {
    to: "/merchant/menu",
    label: "Menu",
    icon: UtensilsCrossed,
    section: "Main",
    perm: "menu.manage",
  },
  {
    to: "/merchant/pdf-menu",
    label: "PDF Menu",
    icon: FileType,
    section: "Store tools",
    perm: "menu.manage",
  },
  {
    to: "/merchant/specials",
    label: "Today's Special",
    icon: Sparkles,
    section: "Store tools",
    perm: "menu.manage",
  },
  {
    to: "/merchant/customers",
    label: "Customers",
    icon: Users,
    section: "Customers & loyalty",
    perm: "customers.manage",
  },
  {
    to: "/merchant/loyalty",
    label: "Loyalty",
    icon: Trophy,
    section: "Customers & loyalty",
    perm: ["rewards.manage", "customers.manage"],
  },
  {
    to: "/merchant/offers",
    label: "Offers",
    icon: TicketPercent,
    section: "Customers & loyalty",
    perm: "customers.manage",
  },
  {
    to: "/merchant/redeem",
    label: "Redeem Offer",
    icon: ScanLine,
    section: "Customers & loyalty",
    perm: ["pos.access", "customers.manage"],
  },
  {
    to: "/merchant/brand",
    label: "Brand & branches",
    icon: Building2,
    section: "Team & settings",
    perm: "settings.manage",
    ownerOnly: true,
  },
  {
    to: "/merchant/team",
    label: "Team",
    icon: UsersRound,
    section: "Team & settings",
    perm: ["staff.manage", "roles.manage"],
  },
  {
    to: "/merchant/ai",
    label: "AI Assistant",
    icon: Bot,
    section: "Tools",
    perm: "reports.view",
  },
  {
    to: "/merchant/subscription",
    label: "Subscription",
    icon: CreditCard,
    section: "Team & settings",
    perm: "settings.manage",
    ownerOnly: true,
  },
  {
    to: "/merchant/settings",
    label: "Settings",
    icon: Settings,
    section: "Team & settings",
    perm: "settings.manage",
  },
  {
    to: "/merchant/store",
    label: "Storefront",
    icon: Store,
    section: "Store tools",
    perm: "settings.manage",
  },
];

function matchNav(pathname: string) {
  const path = pathname.replace(/\/$/, "") || "/merchant";
  if (path === "/merchant") return navItems[0];
  return navItems
    .filter((n) => n.to !== "/merchant/" && (path === n.to || path.startsWith(`${n.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

export function MerchantLayout() {
  const { merchantProfile, signOut, user } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { access, can, isStaff, isLoading } = useAccess();

  // Keep the store-wide notification-sound switch fresh on every merchant
  // device so turning it off elsewhere silences this device too. This updates
  // only the cached audio preference, never the merchant profile state, so it
  // cannot overwrite an in-progress settings form.
  useEffect(() => {
    if (user?.role !== "merchant") return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      void refreshMerchantNotificationSound();
    };
    refresh();
    const interval = setInterval(refresh, 180_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [user?.role]);

  const subscription = merchantProfile?.subscription;
  const posEntitled = subscription ? subscription.features.pos_billing : Boolean(merchantProfile?.pos_enabled ?? true);
  const aiEntitled = subscription ? subscription.ai.enabled : Boolean(merchantProfile?.ai_enabled);

  // Employees see only what their role allows; the owner sees everything,
  // dynamically reflecting subscription entitlements (POS & AI Assistant).
  const decoratedNav = navItems
    .filter((n) => (n.to === "/pos" ? posEntitled : true))
    .map((n) => (n.to === "/merchant/ai" ? { ...n, disabled: !aiEntitled } : n));

  const visibleNav = access
    ? decoratedNav.filter((n) => can(n.perm) && (!n.ownerOnly || !isStaff))
    : isLoading
      ? []
      : decoratedNav.filter((n) => !n.ownerOnly);
  const current = matchNav(pathname);
  const blocked = Boolean(
    access && current && (!can(current.perm) || (current.ownerOnly && isStaff)),
  );
  const canOpenPos = posEntitled && visibleNav.some((item) => item.to === "/pos");

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/auth/merchant", replace: true });
  }

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden border-r border-border bg-card lg:flex">
        <MerchantNav
          navItems={visibleNav}
          currentPath={current?.to}
          onSignOut={handleSignOut}
          businessName={merchantProfile?.business_name}
        />
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-card px-3 sm:gap-3 sm:px-5 lg:px-8">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              aria-label="Open merchant navigation"
              className="grid size-[44px] shrink-0 place-items-center rounded-lg border border-border text-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent
              side="left"
              aria-describedby={undefined}
              className="w-[min(20rem,90vw)] bg-card p-0"
            >
              <SheetTitle className="sr-only">Merchant navigation</SheetTitle>
              <MerchantNav
                navItems={visibleNav}
                currentPath={current?.to}
                businessName={merchantProfile?.business_name}
                onSignOut={handleSignOut}
                onLinkClick={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <Link
            to="/merchant"
            className="inline-flex min-h-11 shrink-0 items-center lg:hidden"
            aria-label="Merchant dashboard"
          >
            <ZentroLogo className="h-4 w-auto sm:h-5" title="" />
          </Link>
          <p className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span className="hidden min-w-0 truncate text-muted-foreground lg:inline">
              Merchant workspace
            </span>
            <ChevronRight
              className="hidden size-3.5 shrink-0 text-muted-foreground lg:block"
              aria-hidden="true"
            />
            <span className="truncate font-bold">{current?.label ?? "Merchant workspace"}</span>
          </p>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <TrialCountdownPill subscription={subscription} isStaff={isStaff} />
            {canOpenPos && (
              <Link
                to="/pos"
                className="hidden min-h-[44px] items-center gap-2 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/85 sm:inline-flex"
              >
                <Monitor className="size-4" aria-hidden="true" />
                Open POS
              </Link>
            )}
            <ThemeCycleButton />
            <MerchantNotificationBell />
          </div>
        </header>

        <SubscriptionStatusBanner subscription={subscription} isStaff={isStaff} />

        {isStaff && access?.worker && (
          <StaffBanner name={access.worker.name} role={access.role.name} />
        )}
        {access && !isStaff && access.staff_mode_available && (
          <div className="flex justify-end px-4 pt-3 lg:px-8">
            <StartStaffModeButton />
          </div>
        )}

        {/* Page content */}
        <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {blocked ? (
            <NoAccess
              links={visibleNav
                .filter((n) => !n.disabled)
                .slice(0, 4)
                .map((n) => ({ to: n.to, label: n.label }))}
            />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
      {!isStaff && aiEntitled && <ChatWidget />}
    </div>
  );
}
