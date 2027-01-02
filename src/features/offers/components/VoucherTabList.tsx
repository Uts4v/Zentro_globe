import type { UseQueryResult } from "@tanstack/react-query";
import { type KeyboardEvent } from "react";
import { cn } from "@/shared/lib/utils";
import type { OfferClaim } from "@/features/offers/api/offers";
import { type WalletTab } from "../hooks/useOffers";
import type { RefObject, Dispatch, SetStateAction } from "react";
import { TABS } from "./MyOffersPresentation";

type VoucherTabListProps = {
  tab: WalletTab;
  queries: Record<WalletTab, UseQueryResult<NoInfer<OfferClaim[]>, Error>>;
  tabRefs: RefObject<(HTMLButtonElement | null)[]>;
  setTab: Dispatch<SetStateAction<WalletTab>>;
  onTabKey: (e: KeyboardEvent<HTMLButtonElement>, index: number) => void;
};

export function VoucherTabList({ tab, queries, tabRefs, setTab, onTabKey }: VoucherTabListProps) {
  return (
    <div
      role="tablist"
      aria-label="Voucher status"
      className="mt-5 grid grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1 sm:max-w-md"
    >
      {TABS.map((t, i) => {
        const selected = tab === t.key;
        const count = queries[t.key].data?.length;
        return (
          <button
            key={t.key}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            id={`wallet-tab-${t.key}`}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="wallet-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => setTab(t.key)}
            onKeyDown={(e) => onTabKey(e, i)}
            className={cn(
              "flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {count !== undefined && (
              <span className={cn("tabular-nums", selected ? "opacity-90" : "opacity-70")}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
