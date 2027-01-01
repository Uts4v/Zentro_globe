import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Compass, CheckCircle2 } from "lucide-react";
import { Voucher } from "./LandingGuestScreens";
import { Reveal } from "./LandingReveal";

const SERVICES = [
  {
    venue: "Café",
    time: "08:15",
    title: "The takeaway queue is building.",
    body: "A regular wants their usual flat white. The next guest orders breakfast to go. The cashier can ring up both orders while the bar and kitchen work from their own tickets.",
    label: "Takeaway · Order 018",
    lines: [
      ["Bar", "2 flat whites"],
      ["Kitchen", "1 toasted bun"],
    ],
    close: "At pickup, the regular can redeem a saved coffee voucher at the counter.",
  },
  {
    venue: "Restaurant",
    time: "12:40",
    title: "Table eight is ready to order.",
    body: "Guests open the table menu on their phones and choose lunch. The kitchen sees the food ticket, the bar sees the drinks, and guests can check how their order is coming along.",
    label: "Dine in · Table 08",
    lines: [
      ["Kitchen", "2 plates of steamed momo"],
      ["Bar", "1 iced hibiscus tea"],
    ],
    close: "When lunch wraps up, the cashier can print the bill for the table.",
  },
  {
    venue: "Bar",
    time: "19:30",
    title: "Dinner and drinks share a table.",
    body: "A group orders drinks and a plate to share. The bartender can start pouring while the kitchen prepares the food. Each station sees just the items it needs to make.",
    label: "Dine in · Table 12",
    lines: [
      ["Bar", "2 ginger spritzes"],
      ["Kitchen", "1 sharing plate"],
    ],
    close:
      "At the end of service, the manager can check which drinks sold and when the bar was busiest.",
  },
] as const;

export function VenueExamples() {
  const [active, setActive] = useState(0);
  const service = SERVICES[active];
  return (
    <section id="zt-venues" className="zt-wrap zt-band" aria-labelledby="zt-venues-title">
      <Reveal>
        <p className="zt-label">01 / Service examples</p>
        <h2 className="zt-heading" id="zt-venues-title">
          What does a shift look like
          <br />
          at your place?
        </h2>
        <p className="zt-deck">
          Pick a venue to follow a sample order from the floor to the team preparing it.
        </p>
      </Reveal>
      <div className="zt-picker" role="group" aria-label="Choose a venue">
        {SERVICES.map(({ venue }, i) => (
          <button
            key={venue}
            type="button"
            aria-pressed={active === i}
            aria-controls="zt-service-example"
            onClick={() => setActive(i)}
          >
            {venue}
          </button>
        ))}
      </div>
      <div id="zt-service-example" className="zt-service" aria-live="polite">
        <div key={service.venue} className="zt-service-copy">
          <p className="zt-label">
            {service.venue} / {service.time}
          </p>
          <h3>{service.title}</h3>
          <p>{service.body}</p>
          <p>{service.close}</p>
        </div>
        <div className="zt-ticket">
          <p className="zt-ticket-label">Sample station ticket</p>
          <h4>{service.label}</h4>
          <dl>
            {service.lines.map(([station, item]) => (
              <div key={station}>
                <dt>{station}</dt>
                <dd>{item}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const REWARDS = [
  {
    name: "Bring a friend",
    title: "Buy 1 flat white, get one free",
    use: "Give a regular a reason to bring someone along for coffee.",
  },
  {
    name: "Birthday treat",
    title: "A pastry for your birthday",
    use: "Offer members a small treat they can show the cashier when they visit.",
  },
  {
    name: "Member perk",
    title: "10% off a member’s lunch",
    use: "Give members a lunch offer they can keep in their wallet for their next visit.",
  },
] as const;

function RewardExamples() {
  const [active, setActive] = useState(0);
  const reward = REWARDS[active];
  return (
    <div className="zt-reward-demo">
      <p className="zt-label">Sample offers</p>
      <div className="zt-picker" role="group" aria-label="Choose a sample offer">
        {REWARDS.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={active === i}
            aria-controls="zt-voucher-example"
            onClick={() => setActive(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div id="zt-voucher-example" aria-live="polite">
        <Voucher large title={reward.title} sample />
        <p className="zt-demo-note">{reward.use}</p>
      </div>
    </div>
  );
}

export function LandingOffers() {
  return (
    <section id="zt-offers" className="zt-offers px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <Reveal>
          <p className="zt-label">04 / Loyalty &amp; offers</p>
          <h2 className="zt-heading">Offers your guests will actually use</h2>
          <p className="mt-4 max-w-md text-muted-foreground">
            Create a voucher in a few taps. Guests keep it in their wallet, show a QR at the
            counter, and your staff confirm it once.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {[
              "Buy one, get one free",
              "Percentage and amount discounts",
              "Birthday and member-only treats",
              "One-time codes that cannot be reused",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#1f8a5b]" />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/offers"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink-contrast px-6 text-sm font-semibold text-white shadow-soft transition-transform active:scale-95"
            >
              <Gift className="h-4 w-4" /> Browse special offers
            </Link>
            <Link
              to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[#d6e7dd] bg-[#f7fcf9] px-6 text-sm font-semibold text-[#16382b] transition-colors hover:bg-[#eaf6f0]"
            >
              <Compass className="h-4 w-4 text-ember" /> Explore cafés
            </Link>
          </div>
        </Reveal>
        <Reveal delay={150} y={50}>
          <RewardExamples />
        </Reveal>
      </div>
    </section>
  );
}
