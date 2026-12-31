import { Link } from "@tanstack/react-router";
import {
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ArrowRight, Coffee, Printer, WifiOff } from "lucide-react";
import { HomeCardScreen, Phone } from "./LandingGuestScreens";

function HeroShell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} className="zt-hero-shell" onPointerMove={onMove}>
      <div className="zt-backdrop" aria-hidden="true">
        <span className="zt-blob zt-blob-a" />
        <span className="zt-blob zt-blob-b" />
        <span className="zt-blob zt-blob-c" />
        <span className="zt-backdrop-grid" />
        <span className="zt-spot" />
        <span className="zt-backdrop-fade" />
      </div>
      {children}
    </div>
  );
}

export function PosTerminal() {
  const tiles = [
    "Flat white",
    "Cappuccino",
    "Masala chai",
    "Cardamom bun",
    "Croissant",
    "Toastie",
    "Iced tea",
    "Lemonade",
    "Brownie",
  ];
  const lines: [string, string][] = [
    ["2× Flat white", "8.40"],
    ["1× Toastie", "8.90"],
    ["1× Iced tea", "4.80"],
  ];
  return (
    <div className="h-[370px] w-[580px] overflow-hidden rounded-[1.8rem] border-[9px] border-black bg-[#f3faf6] text-[#16382b] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.55)]">
      <div className="flex h-9 items-center justify-between bg-[#16382b] px-4 text-[10px] text-white">
        <span className="font-semibold">Zentro POS · Counter 1</span>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5">
          <WifiOff className="h-3 w-3" /> Offline · will sync
        </span>
      </div>
      <div className="flex h-[calc(100%-2.25rem)]">
        <div className="flex-1 p-3">
          <div className="flex gap-1.5 text-[9px] font-semibold">
            {["All", "Coffee", "Tea", "Bakery", "Cold"].map((c, i) => (
              <span
                key={c}
                className={`rounded-full px-2.5 py-1 ${i === 0 ? "bg-[#16382b] text-white" : "bg-[#16382b]/10"}`}
              >
                {c}
              </span>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {tiles.map((t, i) => (
              <div
                key={t}
                className={`rounded-xl p-2.5 ${i === 0 || i === 5 || i === 6 ? "bg-[#c35128]/15 ring-1 ring-[#c35128]/40" : "bg-[#fbfefd]"}`}
              >
                <div className="mb-2 h-8 rounded-lg bg-gradient-to-br from-[#c35128]/25 to-amber-300/30" />
                <p className="text-[10px] font-semibold">{t}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex w-[190px] flex-col border-l border-[#16382b]/10 bg-[#fbfefd] p-3">
          <p className="text-[11px] font-bold">Table 12 · Dine in</p>
          <div className="mt-3 space-y-2 text-[10px]">
            {lines.map(([n, p]) => (
              <div key={n} className="flex justify-between">
                <span>{n}</span>
                <span className="text-[#16382b]/60">${p}</span>
              </div>
            ))}
          </div>
          <div className="mt-auto">
            <div className="flex items-end justify-between border-t border-dashed border-[#16382b]/20 pt-2">
              <span className="text-[10px] text-[#16382b]/60">Total</span>
              <span className="font-display text-xl font-extrabold">$22.10</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[9px] font-bold">
              <span className="rounded-lg bg-[#16382b]/10 py-2">Send KOT</span>
              <span className="rounded-lg bg-[#16382b]/10 py-2">Print bill</span>
            </div>
            <div className="mt-1.5 rounded-lg bg-ember py-2.5 text-center text-[11px] font-bold text-white">
              Charge $22.10
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingHero() {
  const rise = (i: number): CSSProperties => ({ animationDelay: `${120 + i * 110}ms` });
  return (
    <HeroShell>
      <section className="zt-hero zt-wrap">
        <div className="zt-intro">
          <p className="zt-label zt-fade" style={rise(0)}>
            <i /> Hospitality software
          </p>
          <h1>
            <span className="zt-line">
              <span style={rise(1)}>Run your</span>
            </span>
            <span className="zt-line">
              <span style={rise(2)}>whole café</span>
            </span>
            <span className="zt-line">
              <span className="zt-serif" style={rise(3)}>
                from one app.
              </span>
            </span>
          </h1>
          <p className="zt-deck zt-fade" style={rise(4)}>
            Take orders, print kitchen tickets, and reward returning guests. One workspace for your
            floor, kitchen, and counter.
          </p>
          <div className="zt-actions zt-fade" style={rise(5)}>
            <Link
              className="zt-button zt-primary"
              to="/auth/merchant/signup"
              search={{ redirect: undefined }}
            >
              Launch your store free <ArrowRight size={16} />
            </Link>
            <Link
              className="zt-button zt-secondary"
              to="/auth/merchant/login"
              search={{ redirect: undefined }}
            >
              Merchant sign in
            </Link>
          </div>
          <p className="zt-note zt-fade" style={rise(6)}>
            <WifiOff size={15} /> Offline POS <span>·</span> No guest app required
          </p>
        </div>
        <div className="zt-stage zt-fade" style={rise(3)}>
          <div className="zt-stage-head">
            <span>
              <i /> SERVICE PREVIEW
            </span>
            <span>FIG. 01</span>
          </div>
          <div className="zt-stage-art" aria-hidden="true">
            <div className="zt-scene">
              <div className="zt-hero-pos">
                <PosTerminal />
              </div>
              <div className="zt-hero-phone">
                <Phone>
                  <HomeCardScreen />
                </Phone>
              </div>
              <div className="zt-order-slip">
                <Printer size={18} />
                <div>
                  <b>Bar ticket printed</b>
                  <small>Table 12 · Two drinks</small>
                </div>
              </div>
            </div>
          </div>
          <div className="zt-stage-foot">
            <span>01 / COUNTER</span>
            <span>02 / GUEST WALLET</span>
          </div>
        </div>
      </section>
    </HeroShell>
  );
}
