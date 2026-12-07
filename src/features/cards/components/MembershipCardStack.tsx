import { useState, useEffect, useRef, type KeyboardEvent, type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { membershipCardApi } from "@/features/cards/api/cards";
import { type MembershipCard } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { QRCodeSVG } from "qrcode.react";
import { LoyaltyCard } from "@/features/cards/components/LoyaltyCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { ChevronRight, QrCode, Sparkles, Ticket } from "lucide-react";

const cardFrame = "aspect-[1.586/1] min-h-[205px] w-full rounded-[20px]";
const peekOffsets = [28, 50];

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
  const behind = cards.slice(activeIdx + 1, activeIdx + 3);
  const peekHeight = peekOffsets[behind.length - 1] ?? 0;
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
    <section className="flex flex-col" aria-labelledby="my-cards-title">
      <header className="flex items-baseline justify-between px-1">
        <div>
          <h1
            id="my-cards-title"
            className="font-display text-[28px] leading-tight text-foreground"
          >
            My Cards
          </h1>
          {!loading && !error && (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {cards.length === 0 ? "No memberships yet" : `${cards.length} joined`}
            </p>
          )}
        </div>
        {moreCards && !loading && !error && (
          <p role="status" aria-label="Card position" className="text-[11px] text-muted-foreground">
            {activeIdx + 1} / {cards.length}
          </p>
        )}
      </header>

      {error ? (
        <div role="alert" className="glass mt-4 rounded-2xl p-5 text-center">
          <p className="text-sm font-bold text-foreground">Couldn’t load your cards</p>
          <p className="mt-1 wrap-break-word text-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="mt-2 min-h-[44px] px-3 text-sm font-bold text-ember underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <div role="status" className={`relative mt-4 ${cardFrame} motion-safe:animate-pulse`}>
          <span className="sr-only">Loading membership cards</span>
          <div className="absolute inset-x-4 top-0 h-11 rounded-t-[20px] bg-muted/60" />
          <div className="absolute inset-x-2 top-7 h-11 rounded-t-[20px] bg-muted/80" />
          <div className="absolute inset-x-0 top-12 bottom-0 rounded-[20px] bg-muted" />
        </div>
      ) : !activeCard ? (
        <div className="glass mt-6 rounded-3xl px-6 py-14 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-ember-soft text-ember">
            <Sparkles className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-sm font-medium text-foreground">No cards yet</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Join a merchant to start collecting points.
          </p>
          <Link
            to="/map"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            Discover merchants
          </Link>
        </div>
      ) : (
        <>
          <div
            className={`relative isolate mt-5 select-none rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${moreCards ? "touch-[pan-x_pinch-zoom]" : ""}`}
            aria-label={`${activeCard.merchant.name} card ${activeIdx + 1} of ${cards.length}. ${moreCards ? "Use arrow keys to change cards. " : ""}Press Enter to show QR.`}
            role="group"
            tabIndex={0}
            style={{ marginBottom: peekHeight }}
            onKeyDown={onDeckKey}
            onTouchStart={(event) => {
              if (moreCards && event.touches.length === 1) drag.current = event.touches[0].clientY;
            }}
            onTouchMove={(event) => {
              if (event.touches.length !== 1) {
                drag.current = null;
                setDragOffset(0);
              } else if (drag.current != null) {
                setDragOffset(
                  Math.max(-16, Math.min(16, (event.touches[0].clientY - drag.current) * 0.25)),
                );
              }
            }}
            onTouchEnd={endDrag}
            onTouchCancel={() => {
              drag.current = null;
              setDragOffset(0);
            }}
            onWheel={(event) => {
              if (!moreCards || Math.abs(event.deltaY) < 15 || Date.now() - lastWheel.current < 300)
                return;
              lastWheel.current = Date.now();
              step(event.deltaY > 0 ? 1 : -1);
            }}
          >
            {behind.map((card, index) => (
              <div
                key={card.merchant.slug}
                aria-hidden="true"
                onClick={() => step(index + 1)}
                className={`absolute inset-x-0 top-0 cursor-pointer shadow-card ${cardFrame}`}
                style={{
                  transform: `translateY(${peekOffsets[index]}px) scale(${index === 0 ? 0.97 : 0.94})`,
                  zIndex: 2 - index,
                }}
              >
                <LoyaltyCard
                  card={card}
                  cardNumber={card.membership.membership_number_masked}
                  isActive={false}
                />
              </div>
            ))}
            <div
              className={`relative z-10 shadow-elevated ${cardFrame} ${dragOffset === 0 ? "motion-safe:transition-transform" : ""}`}
              style={{ transform: dragOffset ? `translateY(${dragOffset}px)` : undefined }}
            >
              <Link
                to="/m/$slug"
                params={{ slug: activeCard.merchant.slug }}
                aria-label={`Visit ${activeCard.merchant.name}`}
                className="block h-full rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <LoyaltyCard
                  card={activeCard}
                  cardNumber={activeCard.membership.membership_number_masked}
                  isActive
                />
              </Link>
              <button
                type="button"
                aria-label="Show QR"
                onClick={(event) => openQr(event.currentTarget)}
                className="absolute right-4 bottom-7 inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/25 bg-black/65 px-2.5 text-[10px] font-semibold uppercase text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <QrCode className="size-3.5" aria-hidden="true" /> QR
              </button>
            </div>
          </div>

          {moreCards && (
            <div
              role="group"
              aria-label="Choose a membership card"
              className="mt-2 flex flex-wrap justify-center"
            >
              {cards.map((card, index) => (
                <button
                  key={card.merchant.slug}
                  type="button"
                  aria-label={card.merchant.name}
                  aria-pressed={index === activeIdx}
                  onClick={() => setActiveIdx(index)}
                  className="group grid min-h-[30px] min-w-[28px] place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="h-[7px] w-[7px] rounded-full bg-muted-foreground/40 group-aria-pressed:w-5 group-aria-pressed:bg-ember motion-safe:transition-all" />
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Tap card to visit store
          </p>
        </>
      )}

      <div className="mt-2 flex flex-wrap justify-center gap-x-5 text-xs font-semibold text-foreground">
        {activeCard && !loading && !error && (
          <Link
            to="/cards/$merchantSlug"
            params={{ merchantSlug: activeCard.merchant.slug }}
            className="inline-flex min-h-[44px] items-center gap-1 hover:text-ember"
          >
            Card details <ChevronRight className="size-3" aria-hidden="true" />
          </Link>
        )}
        <Link
          to="/offers/mine"
          className="inline-flex min-h-[44px] items-center gap-1 hover:text-ember"
        >
          <Ticket className="size-4" aria-hidden="true" /> Saved offers
        </Link>
      </div>

      {qrCard && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setQrCard(null);
          }}
        >
          <DialogContent
            className="w-[calc(100%-2rem)] max-w-sm glass-strong rounded-3xl text-center"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              qrTrigger.current?.focus();
            }}
          >
            <DialogTitle className="wrap-break-word px-4 font-display text-base">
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
    </section>
  );
}
