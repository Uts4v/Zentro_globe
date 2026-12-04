import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Ellipsis,
  Gift,
  Home,
  Map,
  Moon,
  Sun,
  Trophy,
  User,
  UtensilsCrossed,
  WalletCards,
} from "lucide-react";
import { useAuth } from "@/shared/lib/auth";
import { useTheme } from "@/shared/lib/theme";
import { useQuery } from "@tanstack/react-query";
import { notificationApi } from "@/features/notifications/api/notifications";
import { useState, type ReactNode } from "react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/shared/components/ui/sheet";

type NavItem = {
  to: "/" | "/map" | "/menu" | "/cards" | "/rewards" | "/leaderboard" | "/profile";
  label: string;
  icon: typeof Home;

  /** Other paths that belong to this tab (e.g. Offers lives under Discover). */
  also?: (path: string) => boolean;
};
const isUnder = (path: string, route: string) => path === route || path.startsWith(`${route}/`);
const isMyOffers = (path: string) => isUnder(path, "/offers/mine");
const primaryNav: NavItem[] = [
  { to: "/", label: "Home", icon: Home },
  {
    to: "/map",
    label: "Discover",
    icon: Map,
    also: (path) => isUnder(path, "/stores") || (isUnder(path, "/offers") && !isMyOffers(path)),
  },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed, also: (path) => isUnder(path, "/cart") },
  // Saved membership cards and saved offers are both "Wallet".
  { to: "/cards", label: "Wallet", icon: WalletCards, also: isMyOffers },
];
const moreNav: NavItem[] = [
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/profile", label: "Profile", icon: User },
];

function isActive(item: NavItem, path: string) {
  if (item.to === "/") return path === "/";
  return isUnder(path, item.to) || Boolean(item.also?.(path));
}

const bottomItem =
  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[12px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground data-[current=true]:bg-primary/10 data-[current=true]:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";
const sidebarItem =
  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[current=true]:bg-primary/10 data-[current=true]:font-bold data-[current=true]:text-primary";

function BottomNav({ path }: { path: string }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 mx-auto grid max-w-[460px] grid-cols-5 gap-1 border-t border-border bg-card px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
      aria-label="Customer navigation"
    >
      {primaryNav.map((item) => (
        <CustomerNavLink key={item.to} item={item} path={path} className={bottomItem} />
      ))}
      <Sheet>
        <SheetTrigger
          className={bottomItem}
          data-current={moreNav.some((item) => isActive(item, path))}
        >
          <Ellipsis size={20} aria-hidden="true" />
          More
        </SheetTrigger>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          className="mx-auto max-h-[85dvh] max-w-[460px] overflow-y-auto rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="mb-3 px-3">More</SheetTitle>
          <div className="space-y-1">
            {moreNav.map((item) => (
              <CustomerNavLink
                key={item.to}
                item={item}
                path={path}
                className={sidebarItem}
                closeSheet
              />
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

function CustomerNavLink({
  item,
  path,
  className,
  closeSheet,
}: {
  item: NavItem;
  path: string;
  className: string;
  closeSheet?: boolean;
}) {
  const active = isActive(item, path);
  const Icon = item.icon;
  const link = (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === "/", includeSearch: false }}
      aria-current={active ? "page" : undefined}
      data-current={active}
      className={className}
    >
      <Icon size={20} aria-hidden="true" />
      {item.label}
    </Link>
  );
  return closeSheet ? <SheetClose asChild>{link}</SheetClose> : link;
}
/** Desktop (lg+) navigation for pages that opt into the wide layout. */
function DesktopSidebar({ path }: { path: string }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-card/60 px-4 py-6 lg:flex">
      <Link to="/" aria-label="Zentro home" className="mb-8 inline-flex px-3 text-foreground">
        <ZentroLogo className="h-7 w-auto" title="" />
      </Link>
      <nav aria-label="Customer navigation" className="flex min-h-0 flex-col gap-1 overflow-y-auto">
        {primaryNav.map((item) => (
          <CustomerNavLink key={item.to} item={item} path={path} className={sidebarItem} />
        ))}
        <p className="mt-3 border-t border-border px-3 pt-3 text-xs font-semibold text-muted-foreground">
          More
        </p>
        {moreNav.map((item) => (
          <CustomerNavLink key={item.to} item={item} path={path} className={sidebarItem} />
        ))}
      </nav>
    </aside>
  );
}

export function MobileShell({
  children,
  homeMode = false,
  wide = false,
}: {
  children: ReactNode;
  homeMode?: boolean;
  /**
   * Responsive layout: phone column below md, roomier on tablets, and a
   * sidebar with a full-width content area on desktop (no bottom nav there).
   */
  wide?: boolean;
}) {
  const path = useRouterState({ select: (state) => state.location.pathname });

  if (wide) {
    return (
      <div className="zentro-wide min-h-dvh overflow-x-clip bg-background">
        <DesktopSidebar path={path} />
        <div className="relative mx-auto flex min-h-dvh max-w-[460px] flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] md:max-w-3xl lg:ml-60 lg:max-w-none lg:pb-16">
          <div className="mx-auto flex w-full flex-1 flex-col lg:max-w-[1240px] lg:px-4">
            {children}
          </div>
        </div>
        <div className="lg:hidden">
          <BottomNav path={path} />
        </div>
      </div>
    );
  }

  if (homeMode) {
    return (
      <div className="zh-shell pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {children}
        <BottomNav path={path} />
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-[460px] flex-col overflow-x-hidden bg-background pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
      <BottomNav path={path} />
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getInitial(name: string | null | undefined): string {
  if (!name) return "Z";
  return name.trim().charAt(0).toUpperCase();
}

const compactAction =
  "relative grid size-[44px] shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function TopBar({
  title,
  right,
  homeMode = false,
  compact = false,
}: {
  title?: string;
  right?: ReactNode;
  homeMode?: boolean;
  /** Use when the page supplies its own heading and introduction. */
  compact?: boolean;
}) {
  const { user, loading } = useAuth();
  const { data } = useQuery({
    queryKey: ["notifications", "unreadCount"],
    queryFn: () => notificationApi.unreadCount(),
    enabled: Boolean(user),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  });
  const unreadCount = data?.unread_count ?? 0;
  const firstName = user?.first_name ?? null;
  const initial = getInitial(firstName);
  const { resolved, setTheme, theme } = useTheme();

  function cycleTheme() {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("system");
    else setTheme("light");
  }

  if (homeMode) {
    return (
      <header className="zh-header">
        <div className="zh-header-copy">
          <Link
            to="/"
            className="zh-brand inline-flex items-center text-foreground"
            aria-label="Zentro home"
          >
            <ZentroLogo className="h-7 w-auto" title="" />
          </Link>
          {title ? (
            <p className="zh-page-title">{title}</p>
          ) : loading ? (
            <div className="zh-greeting-skeleton" />
          ) : (
            <div className="zh-greeting">
              <p suppressHydrationWarning>{getGreeting()},</p>
              <p>{firstName || "Welcome"}</p>
            </div>
          )}
        </div>

        <div className="zh-header-actions">
          {right}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Change appearance"
            className="zh-circle-button"
          >
            {resolved === "dark" ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="zh-circle-button zh-bell-button"
          >
            <Bell size={22} />
            {unreadCount > 0 && <span>{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </Link>
          <Link to="/profile" aria-label="Profile" className="zh-avatar">
            <AvatarImage src={user?.avatar_url} initial={initial} />
          </Link>
        </div>
      </header>
    );
  }

  if (compact) {
    return (
      <header className="mx-5 flex items-center justify-between gap-2 border-b border-border pb-3 pt-[max(16px,env(safe-area-inset-top))] sm:mx-7 lg:mx-8">
        <Link
          to="/"
          aria-label="Zentro home"
          className="zentro-topbar-logo inline-flex min-h-[44px] min-w-0 items-center text-foreground"
        >
          <ZentroLogo className="h-5 max-w-full sm:h-6" title="" />
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {right}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Change appearance"
            className={compactAction}
          >
            {resolved === "dark" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          <Link to="/notifications" aria-label="Notifications" className={compactAction}>
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
          <Link to="/profile" aria-label="Profile" className={compactAction}>
            <AvatarImage
              src={user?.avatar_url}
              initial={initial}
              className="size-8 rounded-full object-cover"
              fallbackClassName="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
            />
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="relative z-40 px-6 pb-1 pt-[max(20px,env(safe-area-inset-top))]">
      <div className="flex items-start justify-between gap-4">
        {/* Left: Logo + Greeting */}
        <div className="min-w-0 flex-1">
          <Link
            to="/"
            className="zentro-topbar-logo inline-flex items-center text-foreground"
            aria-label="Zentro home"
          >
            <ZentroLogo className="h-6 w-auto" title="" />
          </Link>
          {title ? (
            <h1 className="mt-2 text-[24px] font-semibold text-foreground">{title}</h1>
          ) : (
            <div className="mt-1">
              <p className="text-[13px] font-medium text-muted-foreground" suppressHydrationWarning>
                {getGreeting()},
              </p>
              <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
                {firstName || "Welcome"}
              </h1>
            </div>
          )}
        </div>
        {/* Right: Action buttons */}
        <div className="flex shrink-0 items-center gap-2.5 pt-1">
          {right}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Change appearance"
            className="grid h-11 w-11 place-items-center rounded-full bg-card text-foreground transition-transform active:scale-95"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {resolved === "dark" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative grid h-12 w-12 place-items-center rounded-full bg-card transition-transform active:scale-95"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <Bell size={20} className="text-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
          <Link
            to="/profile"
            aria-label="Profile"
            className="grid h-12 w-12 place-items-center overflow-hidden rounded-full transition-transform active:scale-95"
            style={{
              boxShadow: "var(--shadow-card)",
              background: "linear-gradient(135deg, #E8E0FF, #D6CCFF)",
              padding: "2px",
            }}
          >
            <AvatarImage
              src={user?.avatar_url}
              initial={initial}
              className="h-full w-full rounded-full object-cover"
              fallbackClassName="flex h-full w-full items-center justify-center rounded-full bg-[#1B1B3A] text-[14px] font-bold text-white"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Profile photo that falls back to the initial if it is missing or fails to load. */
function AvatarImage({
  src,
  initial,
  className,
  fallbackClassName,
}: {
  src?: string | null;
  initial: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <span className={fallbackClassName} aria-hidden="true">
        {initial}
      </span>
    );
  }
  return <img src={src} alt="" className={className} onError={() => setFailedSrc(src)} />;
}
