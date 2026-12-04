import { useState, useEffect, useRef, type KeyboardEvent, type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { membershipCardApi } from "@/features/cards/api/cards";
import { type MembershipCard } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { QRCodeSVG } from "qrcode.react";
import { LoyaltyCard } from "@/features/cards/components/LoyaltyCard";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coffee,
  CreditCard,
  QrCode,
  Ticket,
  WalletCards,
} from "lucide-react";

const arrowButton =
  "grid size-[44px] place-items-center rounded-full border border-border bg-card text-primary hover:bg-muted disabled:opacity-40 disabled:hover:bg-card";
const panelLink =
  "flex min-h-[54px] items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-bold text-foreground hover:bg-muted";

export function MembershipCardStack() {
  const [cards, setCards] = useState<MembershipCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [qrCard, setQrCard] = useState<MembershipCard | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const drag = useRef<number | null>(null);
  const lastWheel = useRef(0);
  const qrTrigger = useRef<HTMLElement | null>(null);
  const { user } = useAuth();
  const transferCode = user?.customer_profile?.transfer_code;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    membershipCardApi
      .list()
      .then((data) => {
        if (!cancelled) {
          setCards(data);
          setActiveIdx((idx) => Math.min(idx, Math.max(0, data.length - 1)));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setError(error instanceof Error ? error.message : "Failed to load cards");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const activeCard = cards[activeIdx];
  const peek = Math.min(2, cards.length - activeIdx - 1);
  const moreCards = cards.length > 1;

  function step(delta: number) {
    setActiveIdx((idx) => Math.max(0, Math.min(idx + delta, cards.length - 1)));
  }

  function openQr(trigger: HTMLElement) {
    qrTrigger.current = trigger;
    setQrCard(activeCard);
  }

  function onDeckKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.currentTarget !== event.target) return;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openQr(event.currentTarget);
    }
  }

  function endDrag(event: TouchEvent<HTMLDivElement>) {
    if (drag.current == null) return;
    const dy = event.changedTouches[0].clientY - drag.current;
    drag.current = null;
    setDragOffset(0);
    if (Math.abs(dy) > 40) step(dy < 0 ? 1 : -1);
  }

  return (
    <>
      <header className="relative isolate flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-gold/25 bg-primary px-5 py-5 text-primary-foreground sm:px-7 sm:py-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-24 -z-10 grid size-64 rotate-[-19deg] place-items-center rounded-full border border-gold/30 ring-12 ring-primary-foreground/5 lg:right-20"
        >
          <WalletCards className="mt-24 size-24 text-primary-foreground/15" strokeWidth={0.8} />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em]">
            Membership &amp; offers
          </p>
          <h1 className="mt-1 font-editorial text-[48px] leading-none sm:text-[62px]">Wallet</h1>
          <p className="mt-2 text-sm leading-snug text-primary-foreground/85">
            Keep your café cards and saved offers in one place.
          </p>
        </div>
      </header>

      <div className="mt-5 grid items-start gap-5 sm:mt-6 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-7">
        <section
          className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
          aria-labelledby="membership-cards"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 id="membership-cards" className="font-editorial text-3xl leading-none sm:text-4xl">
              Membership cards
            </h2>
            {!loading && !error && (
              <p className="text-xs font-semibold text-muted-foreground">
                {cards.length} {cards.length === 1 ? "membership" : "memberships"}
              </p>
            )}
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-border bg-muted p-5 text-center"
            >
              <p className="text-sm font-bold">Couldn’t load your cards</p>
              <p className="mt-1 wrap-break-word text-sm text-muted-foreground">{error}</p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="mt-2 min-h-[44px] px-3 text-sm font-bold text-primary underline-offset-4 hover:underline"
              >
                Try again
              </button>
            </div>
          ) : loading ? (
            <div
              role="status"
              className="mt-4 aspect-[1.586/1] min-h-[205px] max-w-120 rounded-2xl bg-muted motion-safe:animate-pulse"
            >
              <span className="sr-only">Loading membership cards</span>
            </div>
          ) : !activeCard ? (
            <div className="mt-4 grid justify-items-center rounded-xl border border-dashed border-border bg-background px-5 py-8 text-center sm:py-12">
              <span className="grid size-12 place-items-center rounded-full bg-muted text-primary">
                <CreditCard className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-editorial text-3xl leading-none">No membership cards yet</h3>
              <p className="mt-2 max-w-xs text-sm text-muted-foreground">
                Join a café to get its card and start collecting points on your visits.
              </p>
              <Link
                to="/map"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                Discover cafés <ArrowRight className="size-4" />
              </Link>
            </div>
          ) : (
            <div className="mx-auto mt-5 max-w-120">
              <div
                className="relative select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                aria-label={`${activeCard.merchant.name} card ${activeIdx + 1} of ${cards.length}. ${moreCards ? "Use arrow keys to change cards. " : ""}Press Enter to show QR.`}
                role="group"
                tabIndex={0}
                style={{ paddingBottom: peek * 12 }}
                onKeyDown={onDeckKey}
                onTouchStart={(event) => {
                  if (moreCards) drag.current = event.touches[0].clientY;
                }}
                onTouchMove={(event) => {
                  if (drag.current != null)
                    setDragOffset(
                      Math.max(-16, Math.min(16, (event.touches[0].clientY - drag.current) * 0.25)),
                    );
                }}
                onTouchEnd={endDrag}
                onTouchCancel={() => {
                  drag.current = null;
                  setDragOffset(0);
                }}
                onWheel={(event) => {
                  if (
                    !moreCards ||
                    Math.abs(event.deltaY) < 15 ||
                    Date.now() - lastWheel.current < 300
                  )
                    return;
                  lastWheel.current = Date.now();
                  step(event.deltaY > 0 ? 1 : -1);
                }}
              >
                {peek > 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-4 bottom-0 top-4 rounded-[20px] border border-gold/25 bg-muted"
                  />
                )}
                {peek > 0 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Next membership card"
                    onClick={() => step(1)}
                    className="absolute inset-x-2 top-3 rounded-[20px] border border-gold/40 bg-primary/85"
                    style={{ bottom: (peek - 1) * 12 }}
                  />
                )}
                <Link
                  to="/m/$slug"
                  params={{ slug: activeCard.merchant.slug }}
                  aria-label={`Visit ${activeCard.merchant.name}`}
                  className="relative block aspect-[1.586/1] min-h-[205px] rounded-[20px] shadow-md motion-safe:transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  style={{
                    transform: dragOffset === 0 ? undefined : `translateY(${dragOffset}px)`,
                  }}
                >
                  <LoyaltyCard
                    card={activeCard}
                    cardNumber={activeCard.membership.membership_number_masked}
                    themeColor="var(--brand-primary)"
                    isActive
                  />
                </Link>
              </div>

              {moreCards && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Previous card"
                    onClick={() => step(-1)}
                    disabled={activeIdx === 0}
                    className={arrowButton}
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <p
                    role="status"
                    className="min-w-0 wrap-break-word text-center text-xs font-bold text-muted-foreground"
                  >
                    Card {activeIdx + 1} of {cards.length}
                  </p>
                  <button
                    type="button"
                    aria-label="Next card"
                    onClick={() => step(1)}
                    disabled={activeIdx === cards.length - 1}
                    className={arrowButton}
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={(event) => openQr(event.currentTarget)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <QrCode className="size-4" aria-hidden="true" /> Show QR
                </button>
                <Link
                  to="/cards/$merchantSlug"
                  params={{ merchantSlug: activeCard.merchant.slug }}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-bold hover:bg-muted"
                >
                  Card details <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-4">
          <Link to="/offers/mine" className={panelLink}>
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-primary">
              <Ticket className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block">Saved offers</span>
              <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
                View vouchers and check expiry dates
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
          </Link>
          {moreCards && !loading && !error && (
            <section
              aria-labelledby="wallet-switch"
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <h2 id="wallet-switch" className="px-4 py-3 font-editorial text-[26px] leading-none">
                Switch café card
              </h2>
              <ul className="divide-y divide-border border-t border-border">
                {cards.map((card, idx) => (
                  <li key={card.merchant.slug}>
                    <button
                      type="button"
                      aria-pressed={idx === activeIdx}
                      onClick={() => setActiveIdx(idx)}
                      className="flex min-h-[48px] w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-muted aria-pressed:bg-primary/10 aria-pressed:font-bold aria-pressed:text-primary"
                    >
                      <Coffee className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 wrap-break-word">{card.merchant.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {(card.wallet?.points_balance ?? 0).toLocaleString()} pts
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {qrCard && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setQrCard(null);
          }}
        >
          <DialogContent
            className="w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-card text-center"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              qrTrigger.current?.focus();
            }}
          >
            <DialogTitle className="wrap-break-word px-4 font-editorial text-3xl font-normal">
              {qrCard.merchant.name}
            </DialogTitle>
            <DialogDescription>
              {transferCode
                ? "Show this QR code at the café to earn or redeem points."
                : "No transfer code available."}
            </DialogDescription>
            {transferCode && (
              <div className="mx-auto rounded-xl bg-white p-4">
                <QRCodeSVG
                  title="Your membership QR code"
                  value={`zentro-transfer:${transferCode}`}
                  size={180}
                  bgColor="#ffffff"
                  fgColor="#000000"
                />
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
