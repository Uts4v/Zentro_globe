import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Share2, TicketX } from "lucide-react";
import { MobileShell } from "@/shared/components/MobileShell";

import { type OfferClaim } from "@/features/offers/api/offers";
import { VoucherModal } from "../components/VoucherModal";
import { OfferImage } from "../components/OfferVisuals";
import { OfferDetailSkeleton, OfferEmptyState } from "../components/OfferStates";
import { formatDistance, offerPlace } from "../lib/format";
import { useClaimOffer } from "../hooks/useOffers";
import { btnPrimary } from "../lib/ui";
import { useOfferDetail } from "../hooks/useOfferQueries";
import { OfferDetailContent } from "../components/OfferDetailContent";

export function OfferDetailPage({ id, linkToken }: { id: string; linkToken?: string }) {
  const back = `/offers/${id}${linkToken ? `?t=${encodeURIComponent(linkToken)}` : ""}`;
  const { claim, pendingId } = useClaimOffer(back);
  const [openClaim, setOpenClaim] = useState<OfferClaim | null>(null);
  const [justSaved, setJustSaved] = useState<OfferClaim | null>(null);
  const offer = useOfferDetail(id, linkToken);
  const o = offer.data;

  async function getOffer() {
    if (!o) return;
    const result = await claim(o, linkToken);
    if (!result) return;
    if (result.created) setJustSaved(result.claim);
    else setOpenClaim(result.claim);
  }

  async function share() {
    if (!o) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: o.title, text: `${o.merchant.name}: ${o.title}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      // share sheet dismissed: nothing to do
    }
  }

  const claimable = o?.claimable !== false;
  const inWallet = Boolean(o?.my_claim_id) || Boolean(justSaved);
  const place = o ? offerPlace(o.merchant) : "";
  const distance = o ? formatDistance(o.distance_km) : null;
  const details = o ? [...o.conditions] : [];
  // The street address goes in the details only when "Available at" shows the area.
  const showAddress = Boolean(o?.merchant.address && place);

  return (
    <MobileShell wide>
      <div className="flex items-center justify-between px-5 pt-[max(16px,env(safe-area-inset-top))] sm:px-6 lg:px-8 lg:pt-8">
        <Link
          to="/offers"
          className="inline-flex h-11 items-center gap-2 rounded-2xl pr-3 text-sm font-semibold text-foreground hover:text-primary"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Back to offers
        </Link>
        {o && (
          <button
            type="button"
            onClick={share}
            aria-label="Share offer"
            className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-foreground hover:bg-muted"
          >
            <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="px-5 pb-12 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        {offer.isLoading && <OfferDetailSkeleton />}

        {offer.isError && (
          <OfferEmptyState
            icon={TicketX}
            title="This offer is no longer available."
            body="It may have ended or been withdrawn by the store."
            action={
              <Link to="/offers" className={btnPrimary}>
                Browse offers
              </Link>
            }
          />
        )}

        {o && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
            <div className="lg:sticky lg:top-8">
              <OfferImage
                src={o.image_url}
                fallbackSrcs={[o.merchant.cover_url, o.merchant.banner_url, o.merchant.logo_url]}
                categorySlug={o.merchant.category?.slug}
                eager
                sizes="(min-width: 1024px) 600px, 100vw"
                className="aspect-4/3 w-full rounded-[24px] lg:aspect-5/4"
              />
            </div>

            <OfferDetailContent
              o={o}
              distance={distance}
              inWallet={inWallet}
              place={place}
              details={details}
              showAddress={showAddress}
              justSaved={justSaved}
              setOpenClaim={setOpenClaim}
              getOffer={getOffer}
              pendingId={pendingId}
              claimable={claimable}
            />
          </div>
        )}
      </div>

      {openClaim && <VoucherModal claim={openClaim} onClose={() => setOpenClaim(null)} />}
    </MobileShell>
  );
}
