import { useRef, useState, type KeyboardEvent } from "react";

import { TicketCheck } from "lucide-react";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { cn } from "@/shared/lib/utils";
import type { OfferClaim } from "@/features/offers/api/offers";
import { VoucherModal } from "../components/VoucherModal";


import { isEndingSoon } from "../lib/format";
import { useMyOffers, type WalletTab } from "../hooks/useOffers";
import { microLabel } from "../lib/ui";
import { VoucherTabList } from "../components/VoucherTabList";
import { VoucherResults } from "../components/VoucherResults";
import { TABS } from "../components/MyOffersPresentation";

export function MyOffersPage() {
  const [tab, setTab] = useState<WalletTab>("available");
  const [open, setOpen] = useState<OfferClaim | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const queries: Record<WalletTab, ReturnType<typeof useMyOffers>> = {
    available: useMyOffers("available"),
    used: useMyOffers("used"),
    expired: useMyOffers("expired"),
  };
  const current = queries[tab];
  const available = queries.available.data ?? [];
  const expiringSoon = available.filter(
    (c) => c.status === "available" && isEndingSoon(c.expires_at, 7),
  ).length;

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const jump = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (!delta && jump === null) return;
    e.preventDefault();
    const next = jump ?? (index + delta + TABS.length) % TABS.length;
    setTab(TABS[next].key);
    tabRefs.current[next]?.focus();
  }

  return (
    <MobileShell wide>
      <TopBar />
      <div className="px-5 sm:px-6 lg:max-w-5xl lg:px-8">
        <header className="mt-5 lg:mt-8">
          <p className={cn(microLabel, "text-muted-foreground")}>Wallet</p>
          <h1 className="mt-1 text-[40px] font-extrabold leading-none tracking-[-0.035em] text-foreground lg:text-[54px]">
            My Offers
          </h1>
          <p className="mt-2 text-[15px] text-muted-foreground lg:text-base">
            Your saved offers and vouchers.
          </p>
        </header>

        {/* Compact summary */}
        <div className="mt-5 flex items-center gap-4 rounded-[22px] bg-primary px-5 py-4 text-primary-foreground sm:max-w-md">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-foreground/12">
            <TicketCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-extrabold leading-tight">
              {queries.available.isLoading ? "…" : available.length}{" "}
              <span className="text-sm font-semibold opacity-90">ready to use</span>
            </p>
            {expiringSoon > 0 && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs opacity-90">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                {expiringSoon} expiring soon
              </p>
            )}
          </div>
        </div>

        {/* Segmented tabs */}
        <VoucherTabList
          tab={tab}
          queries={queries}
          tabRefs={tabRefs}
          setTab={setTab}
          onTabKey={onTabKey}
        />
      </div>

      <VoucherResults tab={tab} current={current} setOpen={setOpen} />

      {open && <VoucherModal claim={open} onClose={() => setOpen(null)} />}
    </MobileShell>
  );
}
