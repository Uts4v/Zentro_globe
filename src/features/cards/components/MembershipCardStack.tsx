import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { ChevronRight, Layers, QrCode, Sparkles, Store, Ticket } from "lucide-react";
import { useMembershipCards } from "@/features/customer-management/hooks/useCustomerData";
import { useAuth } from "@/shared/lib/auth";
import { LoyaltyCard } from "@/features/cards/components/LoyaltyCard";
import "./membership-wallet.css";

const action =
  "inline-flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-card text-xs font-semibold text-foreground transition-transform active:scale-95";

export function MembershipCardStack() {
  const cardsQuery = useMembershipCards();
  const cards = cardsQuery.data ?? [];
  const count = cards.length;
  const { user } = useAuth();
  const transferCode = user?.customer_profile?.transfer_code;

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState(0);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  const activeIdx = count ? Math.min(index, count - 1) : 0;
  const active = cards[activeIdx];

  function select(next: number) {
    setIndex((next + count) % count);
    setFlipped(false);
    navigator.vibrate?.(8);
  }

  // Throw the top card aside, then let it slide in at the back.
  function throwCard(direction: -1 | 1) {
    if (leaving || count < 2) return;
    if (direction === 1) return select(activeIdx - 1);
    setLeaving(direction);
    window.setTimeout(() => {
      setLeaving(0);
      select(activeIdx + 1);
    }, 220);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--gx", `${((e.clientX - box.left) / box.width) * 100}%`);
    el.style.setProperty("--gy", `${((e.clientY - box.top) / box.height) * 100}%`);
    if (start.current && count > 1) setDrag(e.clientX - start.current.x);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const from = start.current;
    if (!from) return;
    start.current = null;
    setDrag(0);
    const dx = e.clientX - from.x;
    const fast = Math.abs(dx) > 30 && Math.abs(dx) / (Date.now() - from.t) > 0.5;
    if (Math.abs(dx) < 8 && Math.abs(e.clientY - from.y) < 8) setFlipped((f) => !f);
    else if (count > 1 && (Math.abs(dx) > 80 || fast)) throwCard(dx < 0 ? -1 : 1);
  }

  function cancel() {
    start.current = null;
    setDrag(0);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowLeft") throwCard(1);
    else if (e.key === "ArrowRight") throwCard(-1);
    else if (e.key === "Enter" || e.key === " ") setFlipped((f) => !f);
    else return;
    e.preventDefault();
  }

  const heading = (
    <header className="flex items-end justify-between px-1">
      <div>
        <h1 id="my-cards-title" className="font-display text-[32px] leading-tight text-foreground">
          Wallet
        </h1>
        {count > 0 && (
          <p className="text-xs text-muted-foreground">
            {count} {count === 1 ? "membership" : "memberships"}
          </p>
        )}
      </div>
      {count > 1 && (
        <button
          type="button"
          aria-pressed={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border px-4 text-xs font-semibold text-foreground"
        >
          <Layers className="size-4" aria-hidden="true" /> {showAll ? "Stack" : "All cards"}
        </button>
      )}
    </header>
  );

  let body;
  if (cardsQuery.error) {
    body = (
      <div role="alert" className="glass mt-6 rounded-2xl p-5 text-center">
        <p className="text-sm font-bold text-foreground">Couldn’t load your cards</p>
        <p className="mt-1 text-sm text-muted-foreground">{cardsQuery.error.message}</p>
        <button type="button" onClick={() => void cardsQuery.refetch()} className="mt-2 min-h-[44px] px-3 text-sm font-bold text-ember">
          Try again
        </button>
      </div>
    );
  } else if (cardsQuery.isLoading) {
    body = (
      <div role="status" className="wc-frame wc-shimmer mt-12 bg-muted">
        <span className="sr-only">Loading membership cards</span>
      </div>
    );
  } else if (!active) {
    body = (
      <div className="glass mt-6 rounded-3xl px-6 py-14 text-center">
        <Sparkles className="mx-auto size-8 text-ember" aria-hidden="true" />
        <h2 className="mt-4 text-sm font-medium text-foreground">No cards yet</h2>
        <p className="mt-1 text-xs text-muted-foreground">Join a merchant to start collecting points.</p>
        <Link to="/map" className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 text-xs font-medium text-primary-foreground">
          Discover merchants
        </Link>
      </div>
    );
  } else if (showAll) {
    body = (
      <ul className="mt-5">
        {cards.map((card, i) => (
          <li key={card.merchant.slug} className="wc-row" style={{ "--i": i } as CSSProperties}>
            <button
              type="button"
              aria-label={`Open ${card.merchant.name} card`}
              className="wc-frame block text-left"
              onClick={() => {
                select(i);
                setShowAll(false);
              }}
            >
              <LoyaltyCard card={card} cardNumber={card.membership.membership_number_masked} isActive={false} />
            </button>
          </li>
        ))}
      </ul>
    );
  } else {
    body = (
      <>
        <div className="wc-deck">
          {cards.map((card, i) => {
            const pos = (i - activeIdx + count) % count;
            const top = pos === 0;
            const x = top ? (leaving ? `${leaving * 120}%` : `${drag}px`) : "0px";
            const tilt = top ? (leaving ? leaving * 14 : drag / 22) : 0;
            return (
              <div
                key={card.merchant.slug}
                className={`wc-card ${top && drag ? "is-dragging" : ""}`}
                aria-hidden={!top}
                style={{
                  zIndex: count - pos,
                  opacity: pos > 2 ? 0 : 1,
                  pointerEvents: top ? "auto" : "none",
                  transform: `translate(${x}, ${-Math.min(pos, 2) * 20}px) rotate(${tilt}deg) scale(${1 - Math.min(pos, 2) * 0.06})`,
                }}
              >
                <div
                  className={`wc-frame wc-flip ${top && flipped ? "is-flipped" : ""}`}
                  {...(top && {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `${card.merchant.name} card. ${flipped ? "Showing QR code." : "Press Enter to show QR code."}`,
                    onPointerDown,
                    onPointerMove,
                    onPointerUp,
                    onPointerCancel: cancel,
                    onKeyDown,
                  })}
                >
                  <div className="wc-face">
                    <LoyaltyCard card={card} cardNumber={card.membership.membership_number_masked} isActive />
                  </div>
                  <div className="wc-face wc-back">
                    {top && transferCode ? (
                      <QRCodeSVG title="Your membership QR code" value={`zentro-transfer:${transferCode}`} size={132} />
                    ) : (
                      <QrCode className="size-16" aria-hidden="true" />
                    )}
                    <p>{transferCode ? "Show this at the counter" : "No transfer code available"}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {count > 1 && (
          <div role="group" aria-label="Choose a card" className="mt-3 flex flex-wrap justify-center">
            {cards.map((card, i) => (
              <button key={card.merchant.slug} type="button" aria-label={card.merchant.name} aria-pressed={i === activeIdx} onClick={() => select(i)} className="group grid size-8 place-items-center">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40 transition-all group-aria-pressed:w-6 group-aria-pressed:bg-ember" />
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {count > 1 ? "Swipe to switch · Tap to flip" : "Tap the card to flip"}
        </p>

        <div className="mt-5 flex gap-3">
          <button type="button" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)} className={action}>
            <QrCode className="size-5" aria-hidden="true" /> {flipped ? "Hide QR" : "Show QR"}
          </button>
          <Link to="/m/$slug" params={{ slug: active.merchant.slug }} className={action}>
            <Store className="size-5" aria-hidden="true" /> Visit store
          </Link>
          <Link to="/cards/$merchantSlug" params={{ merchantSlug: active.merchant.slug }} className={action}>
            <ChevronRight className="size-5" aria-hidden="true" /> Details
          </Link>
        </div>
      </>
    );
  }

  return (
    <section className="wc" aria-labelledby="my-cards-title">
      {heading}
      {body}
      <Link to="/offers/mine" className="mt-3 flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-border text-sm font-semibold text-foreground">
        <Ticket className="size-4" aria-hidden="true" /> Saved offers
      </Link>
    </section>
  );
}