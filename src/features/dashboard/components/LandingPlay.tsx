import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Plus, Coffee } from "lucide-react";
import { Reveal } from "./LandingReveal";
import "./landing-play.css";

const LAUNCH_STEPS = [
  {
    title: "Check the menu",
    body: "Photograph your printed menu. Review the items Zentro reads, then check prices, sizes, and toppings against the menu your guests see.",
  },
  {
    title: "Run a test order",
    body: "Scan a table code and order one drink and one dish. Ask the bar and kitchen to check their tickets, then follow the order from received to ready.",
  },
  {
    title: "Try the return visit",
    body: "Choose a reward your team can explain in one sentence. Open the voucher in a guest wallet and walk the cashier through redeeming it once.",
  },
] as const;

const MERCHANT_FAQ = [
  ["Do guests need an account to order?", "Guests can scan the table QR code and open the menu in their browser without signing in. They can join the loyalty program if they want to earn points and keep rewards."],
  ["What happens if the internet drops during a shift?", "The counter POS can keep billing offline and sync when the connection returns. For an offline shift, plan around counter billing. Live guest order updates depend on connectivity."],
  ["Can one table send items to both the kitchen and bar?", "Yes. Zentro splits an order into kitchen and bar tickets. A toastie goes to the kitchen and a flat white goes to the bar, even when the guest orders both together."],
  ["How does a cashier redeem a reward?", "The guest opens their voucher and presents its QR code or one-time code. Staff confirm redemption at the counter. The same voucher cannot be redeemed twice."],
  ["What can I review after closing?", "Store reports show sales, best sellers, and busy hours. Check which items moved during the rush and use that information when planning the next shift."],
] as const;

export function LaunchGuide() {
  const [done, setDone] = useState<boolean[]>(LAUNCH_STEPS.map(() => false));
  const count = done.filter(Boolean).length;
  const complete = count === LAUNCH_STEPS.length;
  const toggle = (i: number) => setDone((d) => d.map((v, j) => (j === i ? !v : v)));

  return (
    <section id="zt-launch" className="zt-wrap zt-band" aria-labelledby="zt-launch-title">
      <Reveal>
        <h2 className="zt-heading" id="zt-launch-title">Before your first service</h2>
        <p className="zt-deck">Finish three tasks with your team and fill your opening card.</p>
      </Reveal>

      <div className={`zp-card ${complete ? "is-complete" : ""}`}>
        <div className="zp-slots" aria-hidden>
          {done.map((isDone, i) => (
            <span key={i} className={`zp-slot ${isDone ? "is-stamped" : ""}`}>
              <Coffee size={28} />
            </span>
          ))}
        </div>
        <p aria-live="polite">
          {complete ? "Card full. Your team is ready for service." : `${count} of 3 stamps collected`}
        </p>
        {complete &&
          Array.from({ length: 24 }, (_, i) => (
            <i key={i} aria-hidden className="zp-confetti" style={{ "--i": i } as CSSProperties} />
          ))}
      </div>

      <ol className="zp-quests">
        {LAUNCH_STEPS.map(({ title, body }, i) => (
          <li key={title} className={done[i] ? "is-done" : ""}>
            <span className="zp-num">{i + 1}</span>
            <h3>{title}</h3>
            <p>{body}</p>
            <button type="button" className="zp-btn" aria-pressed={done[i]} onClick={() => toggle(i)}>
              {done[i] ? <><Check size={16} aria-hidden /> Done</> : "Mark as done"}
              <span className="sr-only">: {title}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function MerchantQuestions() {
  return (
    <section id="zt-faq" className="zp-faq" aria-labelledby="zt-faq-title">
      <div className="zt-wrap zp-faq-inner">
        <Reveal>
          <h2 className="zt-heading" id="zt-faq-title">Questions from the counter</h2>
        </Reveal>
        {MERCHANT_FAQ.map(([question, answer]) => (
          <details key={question} name="zp-faq">
            <summary>
              {question}
              <Plus size={20} aria-hidden />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function LandingSignup() {
  const [name, setName] = useState("");

  return (
    <section className="zp-signup">
      <div>
        <h2>Ready to run your place on Zentro?</h2>
        <p>Set up your store, scan your menu, and take your first order today.</p>
        <label htmlFor="zp-name">Try your café’s name on a table sign</label>
        <input id="zp-name" value={name} maxLength={24} placeholder="Your café" onChange={(e) => setName(e.target.value)} />
        <div className="zp-actions">
          <Link to="/auth/merchant/signup" search={{ redirect: undefined }} className="zp-btn zp-primary">
            Launch your store free <ArrowRight size={16} aria-hidden />
          </Link>
          <Link to="/auth/signup" search={{ redirect: undefined }} className="zp-btn">
            I’m a diner: join free
          </Link>
        </div>
      </div>
      <div className="zp-tent" aria-hidden>
        <strong>{name.trim() || "Your café"}</strong>
        <div className="zp-qr" />
        <span>Scan to order</span>
      </div>
    </section>
  );
}