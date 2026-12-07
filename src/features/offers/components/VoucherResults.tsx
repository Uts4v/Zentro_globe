import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CircleCheck, Clock3, Compass, Ticket, WifiOff } from "lucide-react";
import type { OfferClaim } from "@/features/offers/api/offers";
import { WalletCard } from "./WalletCard";
import { OfferEmptyState, WalletCardSkeleton } from "./OfferStates";
import { type WalletTab } from "../hooks/useOffers";
import { btnPrimary } from "../lib/ui";
import type { Dispatch, SetStateAction } from "react";

const EMPTY: Record<WalletTab, { icon: typeof Ticket; title: string; body: string }> = {
  available: {
    icon: Ticket,
    title: "No saved offers yet.",
    body: "Discover nearby deals and save your favorites.",
  },
  used: {
    icon: CircleCheck,
    title: "No offers used yet.",
    body: "Vouchers you redeem show up here.",
  },
  expired: { icon: Clock3, title: "No expired offers.", body: "Nice, nothing has slipped away." },
};

type VoucherResultsProps = {
  tab: WalletTab;
  current: UseQueryResult<NoInfer<OfferClaim[]>, Error>;
  setOpen: Dispatch<SetStateAction<OfferClaim | null>>;
};

export function VoucherResults({ tab, current, setOpen }: VoucherResultsProps) {
  return (
    <section
      id="wallet-panel"
      role="tabpanel"
      aria-labelledby={`wallet-tab-${tab}`}
      className="mt-5 px-5 pb-10 sm:px-6 lg:max-w-5xl lg:px-8"
    >
      {current.isLoading && (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          {Array.from({ length: 3 }, (_, i) => (
            <WalletCardSkeleton key={i} />
          ))}
        </div>
      )}

      {current.isError && (
        <OfferEmptyState
          icon={WifiOff}
          title="We couldn't load your offers."
          body="Check your connection and try again."
          action={
            <button type="button" onClick={() => current.refetch()} className={btnPrimary}>
              Try again
            </button>
          }
        />
      )}

      {current.data?.length === 0 && (
        <OfferEmptyState
          icon={EMPTY[tab].icon}
          title={EMPTY[tab].title}
          body={EMPTY[tab].body}
          action={
            tab === "available" ? (
              <Link to="/offers" className={btnPrimary}>
                <Compass className="h-4 w-4" aria-hidden="true" /> Explore offers
              </Link>
            ) : undefined
          }
        />
      )}

      {current.data && current.data.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          {current.data.map((claim) => (
            <WalletCard key={claim.id} claim={claim} onOpen={() => setOpen(claim)} />
          ))}
        </div>
      )}
    </section>
  );
}
