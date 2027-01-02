import type { PublicOffer } from "../api/offers";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Gift,
  Loader2,
  MapPin,
  Ticket,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { type OfferClaim } from "@/features/offers/api/offers";
import { OfferBadge, OfferImage, StatusChip } from "./OfferVisuals";
import { formatDate, isEndingSoon, offerBadge, offerDescription } from "../lib/format";
import { btnPrimary, btnSecondary, microLabel } from "../lib/ui";
import type { Dispatch, SetStateAction } from "react";

type OfferDetailContentProps = {
  o: PublicOffer;
  distance: string | null;
  inWallet: boolean;
  place: string;
  details: string[];
  showAddress: boolean;
  justSaved: OfferClaim | null;
  setOpenClaim: Dispatch<SetStateAction<OfferClaim | null>>;
  getOffer: () => Promise<void>;
  pendingId: number | null;
  claimable: boolean;
};

export function OfferDetailContent({
  o,
  distance,
  inWallet,
  place,
  details,
  showAddress,
  justSaved,
  setOpenClaim,
  getOffer,
  pendingId,
  claimable,
}: OfferDetailContentProps) {
  return (
    <article className="min-w-0">
      <Link
        to="/m/$slug"
        params={{ slug: o.merchant.slug }}
        className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:bg-mist/60"
      >
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
          <OfferImage
            src={o.merchant.cover_url || o.merchant.banner_url || o.merchant.logo_url}
            categorySlug={o.merchant.category?.slug}
            className="h-full w-full"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-foreground group-hover:text-ember">
            {o.merchant.name}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {[o.merchant.category?.name, o.merchant.area || o.merchant.city]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {o.merchant.address && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" /> {o.merchant.address}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {distance && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {distance}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-ember">
            Explore store{" "}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <OfferBadge label={offerBadge(o)} />
        {isEndingSoon(o.ends_at) && <StatusChip tone="warning">Ending soon</StatusChip>}
        {inWallet && <StatusChip tone="teal">In wallet</StatusChip>}
      </div>
      <h1 className="mt-3 font-editorial text-[36px] leading-[1.04] text-foreground sm:text-[42px] lg:text-[48px]">
        {o.title}
      </h1>
      <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-muted-foreground">
        {offerDescription(o)}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-border py-5">
        <div className="flex gap-3">
          <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <dt className="text-xs text-muted-foreground">Valid until</dt>
            <dd className="text-[15px] font-semibold text-foreground">
              {o.ends_at ? formatDate(o.ends_at) : "No end date"}
            </dd>
          </div>
        </div>
        <div className="flex min-w-0 gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Available at</dt>
            <dd className="text-[15px] font-semibold text-foreground">
              {place || o.merchant.address || o.merchant.name}
            </dd>
          </div>
        </div>
      </dl>

      <section className="mt-6 flex gap-3 rounded-[20px] bg-oat/70 p-5 dark:bg-muted">
        <Gift className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <h2 className={cn(microLabel, "text-foreground")}>What you get</h2>
          <ul className="mt-2 space-y-1 text-[15px] text-foreground">
            {(o.what_you_get?.length ? o.what_you_get : [o.summary]).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </section>

      {(details.length > 0 || o.terms || showAddress) && (
        <section className="mt-6">
          <h2 className={cn(microLabel, "text-foreground")}>Important details</h2>
          {details.length > 0 && (
            <ul className="mt-3 space-y-2 text-[15px] text-muted-foreground">
              {details.map((c) => (
                <li key={c} className="flex gap-2.5">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                  {c}
                </li>
              ))}
            </ul>
          )}
          {o.terms && (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {o.terms}
            </p>
          )}
          {showAddress && (
            <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {o.merchant.address}
            </p>
          )}
        </section>
      )}

      {o.remaining !== null && o.remaining > 0 && o.remaining <= 20 && (
        <p className="mt-5 text-sm font-semibold text-warning">Only {o.remaining} left</p>
      )}

      <div className="mt-7">
        {justSaved ? (
          <div
            role="status"
            className="rounded-[20px] border border-success/30 bg-success/8 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
          >
            <p className="flex items-center gap-2 font-bold text-foreground">
              <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
              Offer saved to your wallet.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setOpenClaim(justSaved)} className={btnPrimary}>
                <Ticket className="h-4 w-4" aria-hidden="true" /> View ticket
              </button>
              <Link to="/offers/mine" className={btnSecondary}>
                Go to My Offers
              </Link>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={getOffer}
            disabled={pendingId === o.id || (!claimable && !o.my_claim_id)}
            className={cn(btnPrimary, "h-14 w-full text-base")}
          >
            {pendingId === o.id ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Ticket className="h-5 w-5" aria-hidden="true" />
            )}
            {pendingId === o.id
              ? "Saving…"
              : o.my_claim_id
                ? "View my ticket"
                : claimable
                  ? "Get Offer"
                  : "No longer available"}
          </button>
        )}
      </div>
    </article>
  );
}
