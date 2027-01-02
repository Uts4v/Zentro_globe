import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Compass, CheckCircle2, Coffee, UtensilsCrossed, Wine, Clock, Sparkles, Printer, QrCode, ScanLine, RotateCcw } from "lucide-react";
import { Reveal } from "./LandingReveal";
import { useLandingInView } from "./useLandingInView";
import "./landing-venues.css";
import "./landing-offers.css";

interface StationTicket {
  station: string;
  accent: "bar" | "kitchen";
  code: string;
  eta: string;
  items: readonly { qty: string; name: string; note: string }[];
}

interface VenueShift {
  id: "cafe" | "restaurant" | "bar";
  venue: string;
  time: string;
  shiftLabel: string;
  title: string;
  summary: string;
  orderMeta: string;
  outcomeBadge: string;
  outcomeText: string;
  tickets: readonly [StationTicket, StationTicket];
}

const SERVICES: readonly VenueShift[] = [
  {
    id: "cafe",
    venue: "Café",
    time: "08:15 AM",
    shiftLabel: "Morning rush",
    title: "The takeaway queue moves itself.",
    summary:
      "Cashiers ring up back-to-back orders in seconds while espresso bar and pastry kitchen work from separate live tickets.",
    orderMeta: "Takeaway · Order #018",
    outcomeBadge: "Loyalty redeemed",
    outcomeText: "Saved coffee voucher applied at pickup",
    tickets: [
      {
        station: "Espresso Bar",
        accent: "bar",
        code: "BAR · #018",
        eta: "2 min",
        items: [
          { qty: "2×", name: "Flat White", note: "Oat milk · Extra hot" },
          { qty: "1×", name: "Iced Americano", note: "Less ice · Takeaway" },
        ],
      },
      {
        station: "Bakery Counter",
        accent: "kitchen",
        code: "KIT · #018",
        eta: "3 min",
        items: [
          { qty: "1×", name: "Toasted Brioche Bun", note: "Warmed · Butter on side" },
          { qty: "1×", name: "Almond Croissant", note: "Paper bag" },
        ],
      },
    ],
  },
  {
    id: "restaurant",
    venue: "Restaurant",
    time: "12:40 PM",
    shiftLabel: "Lunch service",
    title: "Table eight orders without waiting.",
    summary:
      "Guests browse the table QR menu on their phones—food routes straight to kitchen, drinks to bar, with live order status.",
    orderMeta: "Dine-in · Table 08",
    outcomeBadge: "Instant bill print",
    outcomeText: "Split GST receipt printed in 1 tap",
    tickets: [
      {
        station: "Main Kitchen",
        accent: "kitchen",
        code: "KIT · T08",
        eta: "8 min",
        items: [
          { qty: "2×", name: "Steamed Buff Momo", note: "Spicy achar · Serve hot" },
          { qty: "1×", name: "Crispy Chilli Potato", note: "Starter · First out" },
        ],
      },
      {
        station: "Drinks Bar",
        accent: "bar",
        code: "BAR · T08",
        eta: "2 min",
        items: [
          { qty: "1×", name: "Iced Hibiscus Tea", note: "Fresh mint · Tall glass" },
          { qty: "1×", name: "Fresh Lime Soda", note: "Sweet & salted" },
        ],
      },
    ],
  },
  {
    id: "bar",
    venue: "Bar",
    time: "07:30 PM",
    shiftLabel: "Evening service",
    title: "Drinks pour while plates fire.",
    summary:
      "Groups add rounds and sharing plates to one open tab. Bartenders pour immediately while the kitchen sees only its own items.",
    orderMeta: "Open Tab · Table 12",
    outcomeBadge: "Live shift analytics",
    outcomeText: "Peak hour & top-selling drinks tracked",
    tickets: [
      {
        station: "Cocktail Bar",
        accent: "bar",
        code: "BAR · T12",
        eta: "3 min",
        items: [
          { qty: "2×", name: "Ginger Citrus Spritz", note: "Crushed ice · Lime wheel" },
          { qty: "1×", name: "Smoked Old Fashioned", note: "Large cube" },
        ],
      },
      {
        station: "Grill & Plates",
        accent: "kitchen",
        code: "KIT · T12",
        eta: "10 min",
        items: [
          { qty: "1×", name: "Loaded Sharing Platter", note: "4 dips · Extra napkins" },
          { qty: "1×", name: "Truffle Fries", note: "Parmesan dust" },
        ],
      },
    ],
  },
];

const STAGES = [
  { id: 0, label: "1. Order fired", status: "NEW" },
  { id: 1, label: "2. Stations prepping", status: "PREPARING" },
  { id: 2, label: "3. Ready & billed", status: "READY ✓" },
] as const;

function VenueIcon({ id }: { id: VenueShift["id"] }) {
  if (id === "cafe") return <Coffee className="h-4 w-4" aria-hidden="true" />;
  if (id === "restaurant") return <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />;
  return <Wine className="h-4 w-4" aria-hidden="true" />;
}

export function VenueExamples() {
  const [active, setActive] = useState(0);
  const [stage, setStage] = useState<0 | 1 | 2>(1);
  const service = SERVICES[active];
  const currentStage = STAGES[stage];

  const handleVenueChange = (index: number) => {
    setActive(index);
    setStage(1);
  };

  return (
    <section id="zt-venues" className="zshift" aria-labelledby="zt-venues-title">
      <div className="zshift-inner">
        <Reveal>
          <div className="zshift-top">
            <div>
              <span className="zshift-eyebrow">01 / LIVE SHIFT PREVIEW</span>
              <h2 className="zshift-heading" id="zt-venues-title">
                What does a shift look like
                <br />
                at your place?
              </h2>
            </div>

            <div className="zshift-switcher" role="group" aria-label="Choose a venue">
              {SERVICES.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  className="zshift-tab"
                  aria-pressed={active === i}
                  aria-controls="zt-service-example"
                  onClick={() => handleVenueChange(i)}
                >
                  <VenueIcon id={item.id} />
                  <span>{item.venue}</span>
                  <span className="zshift-tab-time">{item.time}</span>
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div
          id="zt-service-example"
          className={`zshift-board zshift-mode-${service.id}`}
          data-stage={stage}
          aria-live="polite"
        >
          {/* Left column: concise story + interactive shift stage switcher */}
          <div key={service.id} className="zshift-copy">
            <div className="zshift-live-pill">
              <span className="zshift-pulse-dot" aria-hidden="true" />
              <span>
                {service.shiftLabel} · {service.time}
              </span>
            </div>

            <h3>{service.title}</h3>
            <p className="zshift-summary">{service.summary}</p>

            {/* Interactive 3-step order progress control */}
            <div className="zshift-flow" role="group" aria-label="Order progress step">
              {STAGES.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  className="zshift-stage-btn"
                  aria-pressed={stage === step.id}
                  onClick={() => setStage(step.id)}
                >
                  {step.label}
                </button>
              ))}
            </div>

            <div className="zshift-meta-strip">
              <span>
                <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Auto-split KOT printers
              </span>
              <span>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Real-time sync
              </span>
            </div>
          </div>

          {/* Right column: Overlapping 3D tilted station KOT board + floating outcome card */}
          <div key={`${service.id}-board`} className="zshift-visual">
            <div className="zshift-order-pill">
              <span>{service.orderMeta}</span>
              <span className={`zshift-status-chip zshift-status-${stage}`}>
                {currentStage.status}
              </span>
            </div>

            <div className="zshift-tickets-stack">
              {service.tickets.map((ticket, idx) => (
                <div
                  key={ticket.code}
                  className={`zshift-kot zshift-kot-${idx === 0 ? "primary" : "secondary"} zshift-kot-accent-${ticket.accent}`}
                >
                  <div className="zshift-kot-head">
                    <div>
                      <span className="zshift-kot-code">{ticket.code}</span>
                      <h4>{ticket.station}</h4>
                    </div>
                    <span className="zshift-kot-eta">
                      {stage === 2 ? "Done ✓" : ticket.eta}
                    </span>
                  </div>

                  <ul className="zshift-kot-lines">
                    {ticket.items.map((line) => (
                      <li key={line.name}>
                        <span className="zshift-kot-qty">{line.qty}</span>
                        <div className="zshift-kot-item">
                          <strong>{line.name}</strong>
                          <span>{line.note}</span>
                        </div>
                        <span
                          className={`zshift-kot-check ${stage === 2 ? "is-done" : ""}`}
                          aria-hidden="true"
                        >
                          {stage === 2 ? "✓" : stage === 1 ? "•" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {/* Overlapping floating outcome badge card */}
              <div className={`zshift-outcome ${stage === 2 ? "is-highlighted" : ""}`}>
                <span className="zshift-outcome-icon" aria-hidden="true">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <span className="zshift-outcome-kicker">{service.outcomeBadge}</span>
                  <strong>{service.outcomeText}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const REWARDS = [
  {
    id: "bogo",
    name: "Bring a friend",
    badge: "BOGO OFFER",
    title: "Buy 1 flat white, get one free",
    code: "BAX3-A9E8T",
    tone: "gold",
    use: "Give regulars an instant reason to bring a friend along for morning coffee.",
  },
  {
    id: "birthday",
    name: "Birthday treat",
    badge: "BIRTHDAY",
    title: "A complimentary pastry on us",
    code: "BDAY-77K2Q",
    tone: "berry",
    use: "Automatically unlock a one-time birthday treat guests keep right in their wallet.",
  },
  {
    id: "member",
    name: "Member perk",
    badge: "VIP MEMBER",
    title: "10% off your weekday lunch",
    code: "VIP10-M4R9",
    tone: "emerald",
    use: "Reward loyal members with repeatable counter perks verified with a single scan.",
  },
] as const;

const OFFER_PERKS = [
  "Buy one, get one free",
  "% and flat bill discounts",
  "Automatic birthday treats",
  "One-time anti-fraud QR",
] as const;

function RewardWalletDeck() {
  const { ref, inView } = useLandingInView<HTMLDivElement>(0.2);
  const [active, setActive] = useState(0);
  const [redeemed, setRedeemed] = useState<Record<string, boolean>>({});
  const activeReward = REWARDS[active];
  const isRedeemed = Boolean(redeemed[activeReward.id]);

  const toggleScan = () => {
    setRedeemed((prev) => ({ ...prev, [activeReward.id]: !prev[activeReward.id] }));
  };

  return (
    <div className="zoffers-wallet">
      <div className="zoffers-tabs" role="group" aria-label="Choose a sample offer">
        {REWARDS.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            className="zoffers-tab"
            aria-pressed={active === i}
            aria-controls="zt-voucher-example"
            onClick={() => setActive(i)}
          >
            {name}
          </button>
        ))}
      </div>

      <div
        id="zt-voucher-example"
        ref={ref}
        className="zoffers-deck"
        data-visible={inView}
        aria-live="polite"
      >
        {REWARDS.map((reward, i) => {
          const pos = (i - active + REWARDS.length) % REWARDS.length;
          const cardRedeemed = Boolean(redeemed[reward.id]);
          return (
            <div
              key={reward.id}
              role="button"
              tabIndex={pos === 0 ? 0 : -1}
              data-pos={pos}
              className={`zoffers-pass zoffers-tone-${reward.tone}`}
              onClick={() => {
                if (pos !== 0) setActive(i);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (pos !== 0) setActive(i);
                }
              }}
              aria-label={`${reward.name}: ${reward.title}`}
            >
              <div className="zoffers-pass-main">
                <div className="zoffers-pass-head">
                  <span className="zoffers-brand-chip">
                    <span className="zoffers-brand-dot" aria-hidden="true">
                      <Coffee className="h-3.5 w-3.5" />
                    </span>
                    Fir &amp; Leaf
                  </span>
                  <span className="zoffers-pass-pill">{reward.badge}</span>
                </div>

                <h3 className="zoffers-pass-title">{reward.title}</h3>

                <div className="zoffers-pass-foot">
                  <div>
                    <span>PREVIEW</span>
                    <b>Example offer</b>
                  </div>
                  <div className="text-right">
                    <span>STATUS</span>
                    <b className={cardRedeemed ? "zoffers-status-redeemed" : ""}>
                      {cardRedeemed ? "Redeemed ✓" : "In wallet"}
                    </b>
                  </div>
                </div>
              </div>

              <div className="zoffers-pass-stub">
                <span className="zoffers-stub-kicker">SCAN AT COUNTER</span>
                <div className="zoffers-qr-box">
                  <QrCode className="h-14 w-14" strokeWidth={1.5} aria-hidden="true" />
                  {cardRedeemed && (
                    <span className="zoffers-qr-verified">
                      <CheckCircle2 className="h-5 w-5" />
                      USED
                    </span>
                  )}
                </div>
                <span className="zoffers-stub-code">{reward.code}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="zoffers-wallet-foot">
        <p className="zoffers-wallet-note">{activeReward.use}</p>
        <button type="button" className="zoffers-scan-btn" onClick={toggleScan}>
          {isRedeemed ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset pass</span>
            </>
          ) : (
            <>
              <ScanLine className="h-3.5 w-3.5" />
              <span>Simulate scan</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function LandingOffers() {
  return (
    <section id="zt-offers" className="zoffers" aria-labelledby="zoffers-heading">
      <div className="zoffers-inner">
        <Reveal className="zoffers-copy">
          <span className="zoffers-eyebrow">04 / LOYALTY &amp; OFFERS</span>
          <h2 id="zoffers-heading">Offers your guests will actually use.</h2>
          <p className="zoffers-lead">
            Create a voucher in a few taps. Guests keep it in their wallet, flash the QR at your
            counter, and your staff verify it once—zero paper slips or duplicate claims.
          </p>

          <ul className="zoffers-perks">
            {OFFER_PERKS.map((perk) => (
              <li key={perk}>
                <span className="zoffers-perk-icon" aria-hidden="true">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <span>{perk}</span>
              </li>
            ))}
          </ul>

          <div className="zoffers-actions">
            <Link to="/offers" className="zoffers-btn-primary">
              <Gift className="h-4 w-4" /> Browse special offers
            </Link>
            <Link
              to="/stores"
              search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
              className="zoffers-btn-secondary"
            >
              <Compass className="h-4 w-4" /> Explore cafés
            </Link>
          </div>
        </Reveal>

        <Reveal delay={120} y={32}>
          <RewardWalletDeck />
        </Reveal>
      </div>
    </section>
  );
}
