import { Link } from "@tanstack/react-router";
import { ChevronDown, LogOut } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { ThemeToggle } from "@/shared/components/ThemeToggle";
import { ClearCacheNavButton } from "@/shared/components/ClearCacheControl";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  section: string;
  disabled?: boolean;
}

interface MerchantNavProps {
  navItems: NavItem[];
  currentPath?: string;
  onSignOut: () => void;
  onLinkClick?: () => void;
  businessName?: string;
}

export function MerchantNav({
  navItems,
  currentPath,
  onSignOut,
  onLinkClick,
  businessName,
}: MerchantNavProps) {
  const sections = new Map<string, NavItem[]>();
  for (const item of navItems) {
    if (item.disabled) continue;
    const items = sections.get(item.section);
    if (items) items.push(item);
    else sections.set(item.section, [item]);
  }

  const renderLink = ({ to, label, icon: Icon }: NavItem) => (
    <Link
      key={to}
      to={to as never}
      activeOptions={{ exact: to === "/merchant/", includeSearch: false }}
      aria-current={currentPath === to ? "page" : undefined}
      onClick={onLinkClick}
      className={cn(
        "flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
        currentPath === to
          ? "bg-primary font-bold text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );

  return (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className="mb-3 shrink-0 rounded-xl bg-spruce px-3.5 pb-3 pt-3 text-on-spruce">
        <Link
          to="/merchant"
          className="inline-flex min-h-10 items-center"
          onClick={onLinkClick}
          aria-label="Merchant dashboard"
        >
          <ZentroLogo className="h-7 w-auto" title="" />
        </Link>
        <p className="mt-1 wrap-break-word text-sm font-bold">{businessName || "Merchant"}</p>
        <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-gold-soft">
          Merchant workspace
        </p>
      </div>

      {/* Nav links */}
      <nav
        aria-label="Merchant navigation"
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1"
      >
        {sections.get("Main")?.map(renderLink)}
        {[...sections].map(([section, items]) => {
          if (section === "Main") return null;
          const containsCurrent = items.some((item) => item.to === currentPath);
          return (
            <details key={section} open={containsCurrent} className="group border-t border-border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-semibold text-foreground hover:bg-muted [&::-webkit-details-marker]:hidden">
                {section}
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-muted-foreground group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="space-y-1 pb-1 pl-3">{items.map(renderLink)}</div>
            </details>
          );
        })}
      </nav>

      <details className="group shrink-0 border-t border-border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
          Preferences
          <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="px-2 py-1">
          <ThemeToggle compact />
        </div>
        <ClearCacheNavButton
          merchant
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        />
      </details>
      <button
        onClick={onSignOut}
        className="flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        Sign out
      </button>
    </div>
  );
}
