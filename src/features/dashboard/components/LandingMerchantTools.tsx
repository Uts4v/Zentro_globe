import { useRef, useState, type KeyboardEvent } from "react";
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
  ScanLine,
  ChartColumn,
  type LucideIcon,
} from "lucide-react";
import { MenuDigitizeScene } from "./MenuDigitizeScene";
import "./landing-tools.css";

const CHAPTERS = [
  {
    id: "scanner",
    label: "Menu AI",
    icon: ScanLine,
    title: "Snap your paper menu.",
    highlight: "Go live.",
    description:
      "Zentro reads each item and price, then groups your menu into categories for the POS.",
  },
  {
    id: "voice",
    label: "Voice alerts",
    icon: Volume2,
    title: "Hear each order",
    highlight: "as it arrives.",
    description: "See how table orders, extra items and payments sound at the counter.",
  },
  {
    id: "kot",
    label: "Split tickets",
    icon: Receipt,
    title: "One order.",
    highlight: "Two stations.",
    description:
      "Drinks go to the bar and food goes to the kitchen. Tap a ticket to mark it served.",
  },
  {
    id: "ledger",
    label: "Daily close",
    icon: ChartColumn,
    title: "See how your",
    highlight: "day went.",
    description: "Pick a day to check sales and orders before you close the register.",
  },
] as const;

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

const ESSENTIALS: readonly { icon: LucideIcon; title: string; spec: string }[] = [
  {
    icon: Receipt,
    title: "Counter POS",
    spec: "Dine-in · Takeaway · Split",
  },
  {
    icon: Printer,
    title: "Thermal Print",
    spec: "80mm USB & LAN · Auto-cut",
  },
  {
    icon: WifiOff,
    title: "Offline POS",
    spec: "Bill offline · Auto sync",
  },
  {
    icon: Boxes,
    title: "Live Stock",
    spec: "Real-time counts · Low alerts",
  },
  {
    icon: Users,
    title: "Staff Roles",
    spec: "Cashier · Waiter · Kitchen",
  },
  {
    icon: Tag,
    title: "Vouchers",
    spec: "BOGO · % Off · Birthdays",
  },
];

function VoiceCounterScene() {
  const [idx, setIdx] = useState(0);
  const active = VOICE_SCENARIOS[idx];

  return (
    <div className="zwb-scene zwb-scene-voice">
      <div className="zwb-stage-bar">
        <span className="zwb-stage-caption">Voice alerts</span>
        <span className="zwb-stage-pill">Sample callout</span>
      </div>

      <div className="zwb-counter-display">
        <div className="zwb-acoustic-emblem" aria-hidden="true">
          <span className="zwb-ripple zwb-ripple-1" />
          <span className="zwb-ripple zwb-ripple-2" />
          <span className="zwb-speaker-core">
            <Volume2 className="h-6 w-6" />
          </span>
        </div>

        <div key={active.id} className="zwb-transcript" aria-live="polite">
          <span className="zwb-transcript-meta">
            {active.table} · {active.time}
          </span>
          <blockquote>{active.spoken}</blockquote>
          <span className="zwb-transcript-total">{active.items}</span>
        </div>

        <div className="zwb-scenario-bar" role="group" aria-label="Sample order callouts">
          {VOICE_SCENARIOS.map((sc, i) => (
            <button key={sc.id} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>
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
      </div>

      {/* Tactile brushed stainless kitchen ticket rail */}
      <div className="zwb-rail-track" aria-hidden="true">
        <span />
        <span />
      </div>

      <div className="zwb-rail-tickets">
        <button
          type="button"
          aria-pressed={bumped.bar}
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
          aria-pressed={bumped.kitchen}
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
        <span className="zwb-stage-caption">Sales this week</span>
        <span className="zwb-stage-pill zwb-pill-ok">GST reconciled</span>
      </div>

      <div className="zwb-ledger-sheet">
        <div className="zwb-ledger-kpis" aria-live="polite">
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
              aria-pressed={dayIdx === i}
              className={`zwb-ledger-col ${i === dayIdx ? "is-active" : ""}`}
              onClick={() => setDayIdx(i)}
              aria-label={`${d.day}: ${d.label}, ${d.orders} orders`}
            >
              <span className="zwb-ledger-bar-wrap">
                <span className="zwb-ledger-bar" style={{ transform: `scaleY(${d.pct / 100})` }} />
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

const previews = [MenuDigitizeScene, VoiceCounterScene, KotRailScene, ShiftLedgerScene];

export function LandingMerchantTools() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const chapter = CHAPTERS[active];

  function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
    let next = active;
    switch (event.key) {
      case "ArrowLeft":
        next = (active + CHAPTERS.length - 1) % CHAPTERS.length;
        break;
      case "ArrowRight":
        next = (active + 1) % CHAPTERS.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = CHAPTERS.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus({ preventScroll: true });
  }

  return (
    <section id="features" className="zwb" data-chapter={chapter.id} aria-label="Merchant tools">
      <div className="zwb-inner">
        <div className="zwb-tabs" role="tablist" aria-label="Merchant platform previews">
          {CHAPTERS.map(({ id, icon: Icon, label }, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`zwb-tab-${id}`}
              ref={(node) => {
                tabs.current[i] = node;
              }}
              aria-controls={`zwb-panel-${id}`}
              aria-selected={active === i}
              tabIndex={active === i ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={moveTab}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        {CHAPTERS.map(({ id, title, highlight, description }, i) => {
          const Preview = previews[i];
          return (
            <div
              key={id}
              role="tabpanel"
              id={`zwb-panel-${id}`}
              aria-labelledby={`zwb-tab-${id}`}
              hidden={i !== active}
              className="zwb-panel"
            >
              <header className="zwb-head">
                <h2>
                  {title}{" "}
                  <em>
                    {highlight}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 204 17"
                      preserveAspectRatio="none"
                      fill="none"
                    >
                      <path
                        d="M3 13C41 4 125 -2 201 7M54 14Q108 7 167 11"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </em>
                </h2>
                <p>{description}</p>
              </header>
              <div className="zwb-stage">
                <Preview active={active === i} />
              </div>
            </div>
          );
        })}
        <div className="zwb-ledger-grid">
          <div className="zwb-ledger-intro">
            <span>Also at the counter</span>
            <span>Included in one plan</span>
          </div>
          <div className="zwb-essentials">
            {ESSENTIALS.map(({ icon: Icon, title, spec }) => (
              <article key={title} className="zwb-essential">
                <span className="zwb-essential-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{spec}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
