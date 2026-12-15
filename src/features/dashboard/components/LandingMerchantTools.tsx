import { type ReactNode } from "react";
import {
  ArrowRight,
  ChefHat,
  Wine,
  Printer,
  Receipt,
  WifiOff,
  Check,
  ChevronRight,
  Boxes,
  Users,
  BarChart3,
  ScanLine,
  Volume2,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "./LandingReveal";
import { useLandingInView } from "./useLandingInView";

const EASE = "cubic-bezier(.2,.7,.2,1)";

function TileShell({
  children,
  className = "",
  dark = false,
}: {
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`zt-tile h-full overflow-hidden rounded-[2rem] p-6 sm:p-8 ${dark ? "zt-tile-dark" : "zt-tile-light"} ${className}`}
    >
      {children}
    </div>
  );
}

function TileTitle({
  icon: Icon,
  title,
  body,
  dark = false,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  dark?: boolean;
}) {
  return (
    <div>
      <span
        className={`grid h-11 w-11 place-items-center rounded-2xl ${dark ? "bg-ember/20 text-ember" : "bg-ember/10 text-ember"}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display text-xl font-bold sm:text-2xl">{title}</h3>
      <p
        className={`mt-2 max-w-md text-sm leading-relaxed ${dark ? "text-white/70" : "text-muted-foreground"}`}
      >
        {body}
      </p>
    </div>
  );
}

function AiScannerTile() {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.3);
  const found: [string, string][] = [
    ["Masala chai", "3.20"],
    ["Veg momo (8 pcs)", "6.50"],
    ["Chicken lolipop", "9.00"],
    ["Cold coffee", "4.80"],
  ];
  return (
    <TileShell dark>
      <TileTitle
        dark
        icon={ScanLine}
        title="AI menu scanner"
        body="Photograph your printed menu. Zentro reads it and builds your items, prices and categories, so you never enter them one by one."
      />
      <div ref={ref} className="mt-7 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <div className="relative mx-auto h-44 w-36 overflow-hidden rounded-xl bg-[#e6f3ec] p-3 text-[#16382b] shadow-lg">
          <p className="text-center font-serif text-sm font-bold">MENU</p>
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="mt-2 flex justify-between gap-2">
              <span
                className="h-1.5 rounded bg-[#16382b]/40"
                style={{ width: `${40 + ((i * 17) % 35)}%` }}
              />
              <span className="h-1.5 w-5 rounded bg-[#16382b]/40" />
            </div>
          ))}
          {inView && (
            <span className="zt-beam absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-[#ff7838]/50 to-transparent" />
          )}
        </div>
        <ChevronRight className="mx-auto hidden h-6 w-6 text-ember sm:block" />
        <div className="space-y-2">
          {found.map(([n, p], i) => (
            <div
              key={n}
              className={`flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-xs ${inView ? "zt-pop" : ""}`}
              style={{ animationDelay: `${600 + i * 450}ms` }}
            >
              <span className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[#bfe8d2]" />
                {n}
              </span>
              <span className="text-white/60">${p}</span>
            </div>
          ))}
        </div>
      </div>
    </TileShell>
  );
}

function VoiceTile() {
  return (
    <TileShell dark className="zt-voice">
      <TileTitle
        icon={Volume2}
        title="Hear every new order"
        body="Zentro speaks each new order aloud, so a busy counter never misses a ticket."
        dark
      />
      <div className="mt-6 rounded-2xl bg-black/15 p-4">
        <div className="flex h-12 items-center justify-center gap-[3px]">
          {Array.from({ length: 28 }).map((_, i) => (
            <span
              key={i}
              className="zt-wave w-1 rounded-full bg-white"
              style={{ height: "100%", animationDelay: `${(i % 9) * 110}ms` }}
            />
          ))}
        </div>
        <p className="mt-3 text-center text-sm font-semibold">“New order. Table 12.”</p>
      </div>
    </TileShell>
  );
}

function KotTile() {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.3);
  const ticket = (title: string, Icon: LucideIcon, rows: string[], delay: number) => (
    <div
      className={`rounded-2xl bg-white/10 p-3 text-xs ${inView ? "zt-pop" : ""}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="flex items-center gap-1.5 font-bold">
        <Icon className="h-3.5 w-3.5 text-ember" />
        {title}
      </p>
      <ul className="mt-2 space-y-1 text-white/70">
        {rows.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
  return (
    <TileShell dark>
      <TileTitle
        dark
        icon={ChefHat}
        title="KOTs that reach the right station"
        body="One order, split automatically. Kitchen to kitchen, bar to bar, each station prints only its own items."
      />
      <div ref={ref} className="mt-6 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div
          className={`rounded-2xl bg-white p-3 text-xs text-[#16382b] ${inView ? "zt-pop" : ""}`}
        >
          <p className="font-bold">Order #204 · Table 12</p>
          <ul className="mt-2 space-y-1 text-[#16382b]/70">
            <li>Halloumi toastie</li>
            <li>Chicken lolipop</li>
            <li>Flat white</li>
            <li>Iced hibiscus tea</li>
          </ul>
        </div>
        <ArrowRight className="mx-auto hidden h-5 w-5 text-ember sm:block" />
        <div className="space-y-2">
          {ticket("Kitchen KOT", ChefHat, ["Halloumi toastie", "Chicken lolipop"], 500)}
          {ticket("Bar KOT", Wine, ["Flat white", "Iced hibiscus tea"], 900)}
        </div>
      </div>
    </TileShell>
  );
}

function AnalyticsTile() {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.3);
  const bars = [38, 52, 44, 68, 60, 92, 78];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <TileShell>
      <TileTitle
        icon={BarChart3}
        title="Full analytics and store reports"
        body="See sales, best sellers and busy hours across every store, with daily reports ready when you close."
      />
      <div ref={ref} className="mt-6">
        <div className="flex h-32 items-end gap-2.5">
          {bars.map((h, i) => (
            <div
              key={days[i]}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            >
              <div
                className={`w-full rounded-t-lg ${i === 5 ? "bg-ember" : "bg-ink/80"}`}
                style={{
                  height: inView ? `${h}%` : "4%",
                  transition: `height 1s ${EASE} ${i * 90}ms`,
                }}
              />
              <span className="text-[10px] text-muted-foreground">{days[i]}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">Sample data</p>
      </div>
    </TileShell>
  );
}

const SMALL: { icon: LucideIcon; t: string; d: string }[] = [
  { icon: Receipt, t: "POS terminal", d: "A fast counter screen for dine-in, takeaway and cash." },
  { icon: Printer, t: "Bill printing", d: "Print bills and kitchen tickets on thermal printers." },
  {
    icon: WifiOff,
    t: "Offline POS",
    d: "Keep billing when the internet drops. Everything syncs when it returns.",
  },
  { icon: Boxes, t: "Stock management", d: "Know what you have and what is running low." },
  { icon: Users, t: "Staff accounts", d: "Give cashiers, waiters and kitchen their own logins." },
  {
    icon: Tag,
    t: "Offers and vouchers",
    d: "Launch buy-one-get-one, discount and birthday offers in minutes.",
  },
];

export function LandingMerchantTools() {
  return (
    <section id="features" className="scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <Reveal className="zt-section-intro">
          <p className="zt-label">02 / Merchant tools</p>
          <h2 className="zt-heading">Everything your floor, kitchen and bar need</h2>
          <p className="mt-4 text-muted-foreground">
            One app replaces the billing software, order pads, stock sheets and loyalty cards.
          </p>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-6">
          <Reveal className="md:col-span-4">
            <AiScannerTile />
          </Reveal>
          <Reveal delay={100} className="md:col-span-2">
            <VoiceTile />
          </Reveal>
          <Reveal className="md:col-span-3">
            <KotTile />
          </Reveal>
          <Reveal delay={100} className="md:col-span-3">
            <AnalyticsTile />
          </Reveal>
          {SMALL.map(({ icon: Icon, t, d }, i) => (
            <Reveal key={t} delay={(i % 3) * 90} className="md:col-span-2">
              <TileShell className="!p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-mist text-ember">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
              </TileShell>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
