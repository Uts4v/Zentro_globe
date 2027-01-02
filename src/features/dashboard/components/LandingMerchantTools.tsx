import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChefHat,
  Wine,
  Printer,
  Receipt,
  WifiOff,
  Boxes,
  Users,
  Tag,
  Volume2,
  Check,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import "./landing-tools.css";

interface ChapterItem {
  id: string;
  num: string;
  kicker: string;
  title: string;
  body: string;
  stat: string;
}

const CHAPTERS: readonly ChapterItem[] = [
  {
    id: "scanner",
    num: "01",
    kicker: "Menu digitization",
    title: "Photograph your printed menu. Go live in a minute.",
    body: "Point your phone at an existing paper menu. Zentro reads dishes, variants, categories, and prices directly into tactile POS tiles—zero manual typing.",
    stat: "Avg setup · 48 sec",
  },
  {
    id: "voice",
    num: "02",
    kicker: "Counter callouts",
    title: "Every incoming order speaks itself aloud.",
    body: "When a table QR order lands during rush hour, your counter announces table number and items clearly so baristas and cashiers stay eyes-up on guests.",
    stat: "Zero missed tickets",
  },
  {
    id: "kot",
    num: "03",
    kicker: "Station-split KOTs",
    title: "One guest order splits cleanly across printers.",
    body: "Espresso shots route to the bar rail while hot plates fire at the kitchen pass. Each station only sees what it needs to prepare.",
    stat: "Bar + Kitchen sync",
  },
  {
    id: "ledger",
    num: "04",
    kicker: "Shift close & ledger",
    title: "Close your register with numbers already reconciled.",
    body: "Watch net sales, peak hours, top-selling dishes, and post-discount GST totals update continuously—ready to export the second you lock up.",
    stat: "Live GST & CSV",
  },
];

const VOICE_SCENARIOS = [
  {
    id: "qr",
    label: "Table QR",
    table: "Table 12 · Dine-in",
    spoken: "“Table twelve — two flat whites, one butter croissant.”",
    time: "Just now",
    items: "3 items · Rs 520",
  },
  {
    id: "addon",
    label: "Add-on",
    table: "Table 08 · Add-on",
    spoken: "“Add-on for table eight — one steamed buff momo.”",
    time: "12s ago",
    items: "1 item · Rs 220",
  },
  {
    id: "paid",
    label: "QR Settled",
    table: "Takeaway #019 · Paid",
    spoken: "“Order nineteen settled via Fonepay QR.”",
    time: "45s ago",
    items: "Paid · Rs 340",
  },
] as const;

const LEDGER_DAYS = [
  { day: "Mon", sales: 21400, label: "Rs 21.4k", orders: 74, pct: 46 },
  { day: "Tue", sales: 26800, label: "Rs 26.8k", orders: 91, pct: 58 },
  { day: "Wed", sales: 24100, label: "Rs 24.1k", orders: 83, pct: 52 },
  { day: "Thu", sales: 32900, label: "Rs 32.9k", orders: 112, pct: 71 },
  { day: "Fri", sales: 39600, label: "Rs 39.6k", orders: 134, pct: 86 },
  { day: "Sat", sales: 46280, label: "Rs 46.3k", orders: 158, pct: 100 },
  { day: "Sun", sales: 37400, label: "Rs 37.4k", orders: 126, pct: 81 },
] as const;

const ESSENTIALS: readonly { num: string; icon: LucideIcon; title: string; desc: string }[] = [
  {
    num: "01",
    icon: Receipt,
    title: "Counter POS terminal",
    desc: "Fast dine-in, takeaway, table transfers, and split payments in two taps.",
  },
  {
    num: "02",
    icon: Printer,
    title: "Silent thermal printing",
    desc: "Direct 80mm USB and LAN receipt printing on macOS and Windows.",
  },
  {
    num: "03",
    icon: WifiOff,
    title: "Offline-first resilience",
    desc: "Keep billing cleanly if Wi-Fi drops; orders sync the moment signal returns.",
  },
  {
    num: "04",
    icon: Boxes,
    title: "Ingredient & stock alerts",
    desc: "Live inventory counts with low-stock warnings before dinner rush hits.",
  },
  {
    num: "05",
    icon: Users,
    title: "Staff logins & roles",
    desc: "Separate permissions for managers, cashiers, waiters, and kitchen crew.",
  },
  {
    num: "06",
    icon: Tag,
    title: "Built-in offers & loyalty",
    desc: "Launch BOGO deals, digital punch cards, and birthday vouchers natively.",
  },
];

function MenuDigitizeScene() {
  const [scanned, setScanned] = useState(true);

  return (
    <div className="zwb-scene zwb-scene-menu">
      <div className="zwb-stage-bar">
        <span className="zwb-stage-caption">Paper Menu → Zentro POS</span>
        <button
          type="button"
          className="zwb-stage-toggle"
          onClick={() => setScanned((s) => !s)}
        >
          {scanned ? "View original paper" : "Digitize to POS"}
        </button>
      </div>

      <div className="zwb-menu-split" data-scanned={scanned}>
        {/* Left: Real tactile printed café menu card */}
        <div className="zwb-paper-menu">
          <div className="zwb-paper-head">
            <span>THE ROASTERY</span>
            <small>MORNING &amp; KITCHEN</small>
          </div>
          <ul className="zwb-paper-list">
            <li>
              <span>Masala Chai</span>
              <b>120</b>
            </li>
            <li>
              <span>Iced Flat White</span>
              <b>190</b>
            </li>
            <li>
              <span>Steamed Veg Momo</span>
              <b>220</b>
            </li>
            <li>
              <span>Chicken Lollipop</span>
              <b>320</b>
            </li>
            <li>
              <span>Butter Croissant</span>
              <b>160</b>
            </li>
          </ul>
          <span className="zwb-paper-beam" aria-hidden="true" />
        </div>

        {/* Right: Clean touch-ready Zentro POS tile grid */}
        <div className="zwb-pos-catalog">
          <div className="zwb-pos-tabs">
            <span className="is-on">All (5)</span>
            <span>Espresso</span>
            <span>Kitchen</span>
          </div>
          <div className="zwb-pos-tiles">
            {[
              { name: "Masala Chai", price: "Rs 120", tag: "Bar" },
              { name: "Iced Flat White", price: "Rs 190", tag: "Bar" },
              { name: "Steamed Momo", price: "Rs 220", tag: "Kitchen" },
              { name: "Butter Croissant", price: "Rs 160", tag: "Bakery" },
            ].map((item, i) => (
              <div
                key={item.name}
                className="zwb-pos-tile"
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="zwb-tile-cat">{item.tag}</span>
                <strong>{item.name}</strong>
                <b>{item.price}</b>
              </div>
            ))}
          </div>
          <div className="zwb-pos-foot">
            <span className="zwb-ok-dot" aria-hidden="true">
              <Check className="h-3 w-3" />
            </span>
            <span>5 items structured · Categories &amp; prices synced</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function VoiceCounterScene() {
  const [idx, setIdx] = useState(0);
  const active = VOICE_SCENARIOS[idx];

  return (
    <div className="zwb-scene zwb-scene-voice">
      <div className="zwb-stage-bar">
        <span className="zwb-stage-caption">Counter Voice Desk</span>
        <span className="zwb-stage-pill">Speaker active</span>
      </div>

      <div className="zwb-counter-display">
        <div className="zwb-acoustic-emblem" aria-hidden="true">
          <span className="zwb-ripple zwb-ripple-1" />
          <span className="zwb-ripple zwb-ripple-2" />
          <span className="zwb-speaker-core">
            <Volume2 className="h-6 w-6" />
          </span>
        </div>

        <div key={active.id} className="zwb-transcript">
          <span className="zwb-transcript-meta">
            {active.table} · {active.time}
          </span>
          <blockquote>{active.spoken}</blockquote>
          <span className="zwb-transcript-total">{active.items}</span>
        </div>

        <div className="zwb-scenario-bar" role="group" aria-label="Sample order callouts">
          {VOICE_SCENARIOS.map((sc, i) => (
            <button
              key={sc.id}
              type="button"
              aria-pressed={idx === i}
              onClick={() => setIdx(i)}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function KotRailScene() {
  const [bumped, setBumped] = useState<{ bar: boolean; kitchen: boolean }>({
    bar: false,
    kitchen: false,
  });

  return (
    <div className="zwb-scene zwb-scene-kot">
      <div className="zwb-stage-bar">
        <span className="zwb-stage-caption">Order #204 · Table 12 (4 items)</span>
        <span className="zwb-stage-hint">Tap a ticket to bump</span>
      </div>

      {/* Tactile brushed stainless kitchen ticket rail */}
      <div className="zwb-rail-track" aria-hidden="true">
        <span />
        <span />
      </div>

      <div className="zwb-rail-tickets">
        <button
          type="button"
          className={`zwb-thermal-slip zwb-slip-bar ${bumped.bar ? "is-bumped" : ""}`}
          onClick={() => setBumped((prev) => ({ ...prev, bar: !prev.bar }))}
        >
          <div className="zwb-slip-head">
            <span className="zwb-slip-station">
              <Wine className="h-3.5 w-3.5" /> BAR PRINTER 01
            </span>
            <span className="zwb-slip-time">12:42</span>
          </div>
          <div className="zwb-slip-table">TABLE 12 · DINE-IN</div>
          <ul className="zwb-slip-items">
            <li>
              <span>2× Flat White</span>
              <small>Oat milk · Extra hot</small>
            </li>
            <li>
              <span>1× Iced Hibiscus Tea</span>
              <small>Less ice · Tall</small>
            </li>
          </ul>
          <div className="zwb-slip-foot">
            {bumped.bar ? "SERVED ✓ (Tap to undo)" : "PREP · 2 MIN"}
          </div>
        </button>

        <button
          type="button"
          className={`zwb-thermal-slip zwb-slip-kitchen ${bumped.kitchen ? "is-bumped" : ""}`}
          onClick={() => setBumped((prev) => ({ ...prev, kitchen: !prev.kitchen }))}
        >
          <div className="zwb-slip-head">
            <span className="zwb-slip-station">
              <ChefHat className="h-3.5 w-3.5" /> KITCHEN PASS 02
            </span>
            <span className="zwb-slip-time">12:42</span>
          </div>
          <div className="zwb-slip-table">TABLE 12 · DINE-IN</div>
          <ul className="zwb-slip-items">
            <li>
              <span>1× Halloumi Toastie</span>
              <small>Chilli honey · Sourdough</small>
            </li>
            <li>
              <span>1× Chicken Lollipop</span>
              <small>Extra spicy · Serve hot</small>
            </li>
          </ul>
          <div className="zwb-slip-foot">
            {bumped.kitchen ? "SERVED ✓ (Tap to undo)" : "FIRE · 7 MIN"}
          </div>
        </button>
      </div>
    </div>
  );
}

function ShiftLedgerScene() {
  const [dayIdx, setDayIdx] = useState(5);
  const current = LEDGER_DAYS[dayIdx];

  return (
    <div className="zwb-scene zwb-scene-ledger">
      <div className="zwb-stage-bar">
        <span className="zwb-stage-caption">Daily Close Ledger</span>
        <span className="zwb-stage-pill zwb-pill-ok">GST Reconciled</span>
      </div>

      <div className="zwb-ledger-sheet">
        <div className="zwb-ledger-kpis">
          <div>
            <span>{current.day} Net Sales</span>
            <strong>{current.label}</strong>
          </div>
          <div>
            <span>Orders</span>
            <strong>{current.orders}</strong>
          </div>
          <div>
            <span>Repeat Guests</span>
            <strong>41%</strong>
          </div>
        </div>

        <div className="zwb-ledger-chart" role="group" aria-label="Weekly sales breakdown">
          {LEDGER_DAYS.map((d, i) => (
            <button
              key={d.day}
              type="button"
              className={`zwb-ledger-col ${i === dayIdx ? "is-active" : ""}`}
              onClick={() => setDayIdx(i)}
              onMouseEnter={() => setDayIdx(i)}
              aria-label={`${d.day}: ${d.label}, ${d.orders} orders`}
            >
              <span className="zwb-ledger-bar-wrap">
                <span
                  className="zwb-ledger-bar"
                  style={{ transform: `scaleY(${d.pct / 100})` }}
                />
              </span>
              <span className="zwb-ledger-day">{d.day}</span>
            </button>
          ))}
        </div>

        <div className="zwb-ledger-movers">
          <div>
            <span>Top Drink</span>
            <b>Flat White · 64 sold</b>
          </div>
          <div>
            <span>Top Kitchen</span>
            <b>Steamed Momo · 41 sold</b>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingMerchantTools() {
  const [active, setActive] = useState(0);
  const chapterRefs = useRef<(HTMLElement | null)[]>([]);

  // Lightweight IntersectionObserver updates the sticky right-hand workbench as you scroll naturally.
  useEffect(() => {
    const nodes = chapterRefs.current.filter((n): n is HTMLElement => n !== null);
    if (nodes.length === 0 || typeof IntersectionObserver === "undefined") return;

    const visible = new Set<number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.idx);
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) visible.add(idx);
          else visible.delete(idx);
        }
        if (visible.size > 0) {
          const next = Math.min(...visible);
          setActive((prev) => (prev === next ? prev : next));
        }
      },
      {
        rootMargin: "-26% 0px -42% 0px",
        threshold: 0.1,
      },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const focusChapter = useCallback((idx: number) => {
    setActive(idx);
    const node = chapterRefs.current[idx];
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <section id="features" className="zwb" data-chapter={active} aria-labelledby="zwb-heading">
      <div className="zwb-inner">
        {/* Swiss editorial masthead */}
        <header className="zwb-masthead">
          <div className="zwb-meta-rule">
            <span>02 — MERCHANT PLATFORM</span>
            <span>FLOOR · KITCHEN · BAR · BACK OFFICE</span>
          </div>
          <div className="zwb-head-grid">
            <h2 id="zwb-heading">
              Everything your floor,
              <br />
              kitchen and bar need.
            </h2>
            <p className="zwb-lead">
              One quiet, fast operating system replaces disconnected billing software, paper KOT
              pads, stock spreadsheets, and third-party stamp apps.
            </p>
          </div>
        </header>

        {/* Sticky Interactive Workbench: Editorial chapters on left, living product stage on right */}
        <div className="zwb-workbench">
          <div className="zwb-chapters">
            {CHAPTERS.map((ch, i) => {
              const isActive = i === active;
              return (
                <article
                  key={ch.id}
                  ref={(el) => {
                    chapterRefs.current[i] = el;
                  }}
                  data-idx={i}
                  data-active={isActive}
                  className="zwb-chapter"
                  onClick={() => focusChapter(i)}
                >
                  <div className="zwb-chapter-head">
                    <span className="zwb-chapter-num">{ch.num}</span>
                    <span className="zwb-chapter-kicker">{ch.kicker}</span>
                    <span className="zwb-chapter-stat">{ch.stat}</span>
                  </div>
                  <h3>{ch.title}</h3>
                  <p>{ch.body}</p>
                </article>
              );
            })}
          </div>

          <div className="zwb-stage-col">
            <div className="zwb-stage-frame">
              <div className="zwb-stage-dots" role="tablist" aria-label="Merchant platform previews">
                {CHAPTERS.map((ch, i) => (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    onClick={() => setActive(i)}
                  >
                    <span>{ch.num}</span>
                    <span className="zwb-dot-label">{ch.kicker}</span>
                  </button>
                ))}
              </div>

              <div className="zwb-stage-viewport">
                <div className="zwb-layer" data-show={active === 0}>
                  <MenuDigitizeScene />
                </div>
                <div className="zwb-layer" data-show={active === 1}>
                  <VoiceCounterScene />
                </div>
                <div className="zwb-layer" data-show={active === 2}>
                  <KotRailScene />
                </div>
                <div className="zwb-layer" data-show={active === 3}>
                  <ShiftLedgerScene />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Architectural Swiss Hairline Index Grid for the 6 counter essentials */}
        <div className="zwb-ledger-grid">
          <div className="zwb-ledger-intro">
            <span>AND EVERYTHING ELSE AT THE COUNTER</span>
            <span>INCLUDED IN ONE PLAN</span>
          </div>
          <div className="zwb-essentials">
            {ESSENTIALS.map(({ num, icon: Icon, title, desc }) => (
              <article key={title} className="zwb-essential">
                <div className="zwb-essential-top">
                  <span className="zwb-essential-num">{num}</span>
                  <span className="zwb-essential-icon" aria-hidden="true">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <h3>
                  {title}
                  <ArrowUpRight className="zwb-essential-arrow h-4 w-4" aria-hidden="true" />
                </h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
