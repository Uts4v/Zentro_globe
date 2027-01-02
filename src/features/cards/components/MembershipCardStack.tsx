import { useRef, useState, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Info,
  Layers,
  Map,
  QrCode,
  Sparkles,
  Store,
  Ticket,
} from "lucide-react";
import { useMembershipCards } from "@/features/customer-management/hooks/useCustomerData";
import { useAuth } from "@/shared/lib/auth";
import type { MembershipCard } from "@/shared/types/api.types";
import { LoyaltyCard } from "./LoyaltyCard";
import { MembershipProgress } from "./MembershipProgress";

const action =
  "inline-flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card text-[13px] font-bold transition-colors hover:bg-accent motion-safe:active:scale-95";
const arrow =
  "grid size-[44px] place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-accent motion-safe:active:scale-95";
const shortcut =
  "flex min-h-[60px] items-center gap-3 px-4 text-sm font-bold transition-colors hover:bg-mist";
const layout = "grid gap-5 md:grid-cols-2 md:gap-6 xl:gap-10";

function CardSwitcher({
  card,
  index,
  count,
  onSelect,
}: {
  card: MembershipCard;
  index: number;
  count: number;
  onSelect: (index: number) => void;
}) {
  const { user } = useAuth();
  const transferCode = user?.customer_profile?.transfer_code;
  const [qrSlug, setQrSlug] = useState<string | null>(null);
  const flipped = qrSlug === card.merchant.slug;
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);

  function toggle() {
    setQrSlug(flipped ? null : card.merchant.slug);
  }

  function step(delta: number) {
    if (count < 2) return;
    setQrSlug(null);
    onSelect((index + delta + count) % count);
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    if (!from || from.id !== event.pointerId) return;
    start.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.removeProperty("--drag");
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    moved.current = moved.current || Math.abs(dx) > 8 || Math.abs(dy) > 8;
    if (event.type === "pointerup" && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
      step(dx < 0 ? 1 : -1);
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[510px]">
      <p className="sr-only" role="status">
        {card.merchant.name}, {card.wallet.points_balance} points, {card.wallet.tier}. Card{" "}
        {index + 1} of {count}.
        {flipped &&
          (transferCode ? "Show the QR code at the counter." : "No transfer code available.")}
      </p>
      <button
        type="button"
        className="wallet-swipe cursor-pointer rounded-[22px] focus-visible:outline-offset-4"
        aria-label={`${card.merchant.name} card, ${card.wallet.points_balance} points. ${flipped ? "Hide" : "Show"} QR code`}
        aria-pressed={flipped}
        onKeyDown={(e) => {
          if (count > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            e.preventDefault();
            step(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          moved.current = false;
          start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = start.current;
          if (!from || from.id !== e.pointerId) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > 8) moved.current = true;
          if (count < 2 || !moved.current) return;
          e.currentTarget.dataset.dragging = "";
          e.currentTarget.style.setProperty(
            "--drag",
            `${Math.max(-38, Math.min(38, dx * 0.32))}px`,
          );
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onClick={(e) => {
          if (!e.detail || !moved.current) toggle();
        }}
      >
        <span
          key={card.merchant.slug}
          className="wallet-flip pointer-events-none"
          data-flipped={flipped}
          aria-hidden="true"
        >
          <LoyaltyCard card={card} />
          <span className="wallet-qr">
            {transferCode && (
              <QRCodeSVG
                title="Your membership QR code"
                value={`zentro-transfer:${transferCode}`}
                size={200}
                marginSize={4}
                className="h-[74%] max-h-[212px] w-auto rounded-[10px] bg-white"
              />
            )}
            <span className="text-[13px] font-semibold">
              {transferCode ? "Show at the counter" : "No transfer code available"}
            </span>
          </span>
        </span>
      </button>
      {count > 1 && (
        <div
          className="mt-3 flex items-center justify-center gap-4"
          role="group"
          aria-label="Choose a card"
        >
          <button
            type="button"
            aria-label="Previous card"
            className={arrow}
            onClick={() => step(-1)}
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-[13px] font-semibold text-muted-foreground tabular-nums">
            {index + 1} of {count}
          </span>
          <button type="button" aria-label="Next card" className={arrow} onClick={() => step(1)}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2.5 md:gap-3">
        <button
          type="button"
          aria-pressed={flipped}
          onClick={toggle}
          className="inline-flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#165c39] text-[13px] font-bold text-white transition-colors hover:bg-[#10432a] motion-safe:active:scale-95"
        >
          <QrCode className="size-5" aria-hidden="true" />
          {flipped ? "Hide QR" : "Show QR"}
        </button>
        <Link to="/m/$slug" params={{ slug: card.merchant.slug }} className={action}>
          <Store className="size-5" aria-hidden="true" /> Visit store
        </Link>
        <Link
          to="/cards/$merchantSlug"
          params={{ merchantSlug: card.merchant.slug }}
          className={action}
        >
          <Info className="size-5" aria-hidden="true" /> Details
        </Link>
      </div>
    </div>
  );
}

function WalletLinks({ transfer }: { transfer: boolean }) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-card card-shadow">
      <Link to="/offers/mine" className={shortcut}>
        <span className="grid size-9 place-items-center rounded-xl bg-[#fce8ce] text-[#975824]">
          <Ticket className="size-5" aria-hidden="true" />
        </span>
        Saved offers{" "}
        <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
      {transfer && (
        <Link to="/transfers" search={{ code: undefined }} className={shortcut}>
          <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
            <ArrowRightLeft className="size-5" aria-hidden="true" />
          </span>
          Send points{" "}
          <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
      <Link to="/stores" search={{ view: "list" }} className={shortcut}>
        <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Map className="size-5" aria-hidden="true" />
        </span>
        Discover stores{" "}
        <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function MembershipCardStack({
  selected,
  setSelected,
}: {
  selected: string | null;
  setSelected: (slug: string) => void;
}) {
  const cardsQuery = useMembershipCards();
  const cards = cardsQuery.data ?? [];
  const count = cards.length;
  const heading = useRef<HTMLHeadingElement>(null);
  const [gallery, setGallery] = useState(false);
  const index = Math.max(
    0,
    cards.findIndex((c) => c.merchant.slug === selected),
  );
  const active = cards[index];
  const all = gallery && count > 1;
  function select(next: number) {
    setSelected(cards[next].merchant.slug);
    if (gallery) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
    setGallery(false);
  }
  return (
    <section className="mx-auto max-w-[1080px]" aria-labelledby="my-cards-title">
      <header className="mb-5 flex items-center justify-between gap-2 md:my-7">
        <div>
          <h1
            ref={heading}
            tabIndex={-1}
            id="my-cards-title"
            className="text-[34px] leading-tight font-bold tracking-[-.045em] md:text-[44px]"
          >
            Wallet
          </h1>
          {count > 0 && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {count} {count === 1 ? "membership" : "memberships"}
            </p>
          )}
        </div>
        {count > 1 && (
          <button
            type="button"
            aria-pressed={all}
            onClick={() => setGallery(!all)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold hover:bg-mist"
          >
            {all ? <CreditCard className="size-4" /> : <Layers className="size-4" />}
            {all ? "Single card" : "All cards"}
          </button>
        )}
      </header>
      {cardsQuery.isPending ? (
        <div role="status" className={layout}>
          <span className="sr-only">Loading membership cards</span>
          <div className="aspect-[1.6] rounded-[24px] bg-muted motion-safe:animate-pulse" />
          <div className="h-52 rounded-[24px] bg-muted motion-safe:animate-pulse" />
        </div>
      ) : !active ? (
        <div className={layout}>
          {cardsQuery.error ? (
            <div
              role="alert"
              className="rounded-[22px] border border-border bg-card p-8 text-center"
            >
              <p className="text-base font-bold">Couldn’t load your cards</p>
              <button
                type="button"
                onClick={() => void cardsQuery.refetch()}
                className="mt-3 min-h-[44px] rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground"
              >
                Try again
              </button>
            </div>
          ) : (
            <div className="rounded-[24px] bg-mist px-5 py-10 text-center">
              <Sparkles className="mx-auto size-8 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold">No cards yet</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Join a store to start collecting points.
              </p>
            </div>
          )}
          <WalletLinks transfer={false} />
        </div>
      ) : all ? (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card, i) => (
              <li key={card.merchant.slug} className="min-w-0">
                <button
                  type="button"
                  className="block w-full cursor-pointer rounded-[22px] focus-visible:outline-offset-4 motion-safe:transition-transform motion-safe:hover:-translate-y-1"
                  aria-label={`Open ${card.merchant.name} card, ${card.wallet.points_balance} points`}
                  onClick={() => select(i)}
                >
                  <LoyaltyCard card={card} />
                </button>
              </li>
            ))}
          </ul>
          <Link
            to="/offers/mine"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-bold hover:bg-mist"
          >
            <Ticket className="size-4" aria-hidden="true" /> Saved offers
          </Link>
        </>
      ) : (
        <div className={layout}>
          <CardSwitcher card={active} index={index} count={count} onSelect={select} />
          <div className="flex min-w-0 flex-col gap-4 md:flex-col-reverse md:justify-end">
            <WalletLinks transfer={active.transfer_enabled} />
            <MembershipProgress card={active} />
          </div>
        </div>
      )}
    </section>
  );
}
