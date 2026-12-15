import { Link } from "@tanstack/react-router";
import { Sparkles, ArrowRight, Coffee, Check, ChevronRight } from "lucide-react";
import { Reveal } from "./LandingReveal";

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
  [
    "Do guests need an account to order?",
    "Guests can scan the table QR code and open the menu in their browser without signing in. They can join the loyalty program if they want to earn points and keep rewards.",
  ],
  [
    "What happens if the internet drops during a shift?",
    "The counter POS can keep billing offline and sync when the connection returns. For an offline shift, plan around counter billing. Live guest order updates depend on connectivity.",
  ],
  [
    "Can one table send items to both the kitchen and bar?",
    "Yes. Zentro splits an order into kitchen and bar tickets. A toastie goes to the kitchen and a flat white goes to the bar, even when the guest orders both together.",
  ],
  [
    "How does a cashier redeem a reward?",
    "The guest opens their voucher and presents its QR code or one-time code. Staff confirm redemption at the counter. The same voucher cannot be redeemed twice.",
  ],
  [
    "What can I review after closing?",
    "Store reports show sales, best sellers, and busy hours. Check which items moved during the rush and use that information when planning the next shift.",
  ],
] as const;

export function LaunchGuide() {
  return (
    <section id="zt-launch" className="zt-wrap zt-band" aria-labelledby="zt-launch-title">
      <Reveal>
        <p className="zt-label">05 / Opening checklist</p>
        <h2 className="zt-heading" id="zt-launch-title">
          Before your first service
        </h2>
        <p className="zt-deck">
          Use a quiet moment before opening to walk your team through one order and one reward.
        </p>
      </Reveal>
      <ol className="zt-launch-steps">
        {LAUNCH_STEPS.map(({ title, body }, i) => (
          <li key={title}>
            <Reveal delay={i * 70}>
              <span className="zt-step-number">0{i + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function MerchantQuestions() {
  return (
    <section id="zt-faq" className="zt-faq" aria-labelledby="zt-faq-title">
      <div className="zt-wrap zt-faq-layout">
        <Reveal>
          <p className="zt-label">06 / Merchant FAQ</p>
          <h2 className="zt-heading" id="zt-faq-title">
            Questions from
            <br />
            the counter
          </h2>
        </Reveal>
        <div>
          {MERCHANT_FAQ.map(([question, answer]) => (
            <details key={question}>
              <summary>
                {question}
                <ChevronRight size={17} aria-hidden />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingSignup() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-28">
      <Reveal>
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2.5rem] zt-signup px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <Sparkles aria-hidden className="absolute -left-6 -top-6 h-40 w-40 text-white/10" />
          <Coffee aria-hidden className="absolute -bottom-8 -right-4 h-48 w-48 text-white/10" />
          <h2 className="relative font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
            Ready to run your place on Zentro?
          </h2>
          <p className="relative mx-auto mt-4 max-w-md text-white/90">
            Set up your store, scan your menu, and take your first order today.
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/auth/merchant/signup"
              search={{ redirect: undefined }}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-[#202239] transition-transform active:scale-95"
            >
              Launch your store free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/auth/signup"
              search={{ redirect: undefined }}
              className="inline-flex h-12 items-center rounded-full border border-white/50 px-7 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              I'm a diner: join free
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
