import { type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { copy } from "@/features/inventory/copy";
import { type NavParams, type View } from "@/features/inventory/context";

type InventoryNavigationProps = {
  nav: { view: View; label: string; icon: LucideIcon; covers?: View[] }[];
  active: View;
  go: (next: View, nextParams?: NavParams) => void;
};

export function InventoryNavigation({ nav, active, go }: InventoryNavigationProps) {
  return (
    <nav aria-label={copy.nav.title}>
      <ul className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-2">
        {nav.map((n) => {
          const isActive = n.view === active;
          return (
            <li key={n.view}>
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => go(n.view)}
                className={cn(
                  "flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <n.icon className="h-4 w-4" aria-hidden="true" />
                {n.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
