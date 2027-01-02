import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Plus, ScanLine, ChefHat, Gift, Sparkles } from "lucide-react";
import { Reveal } from "./LandingReveal";
import { useLandingInView } from "./useLandingInView";
import "./landing-play.css";
import "./landing-launch.css";

const LAUNCH_STEPS = [
  {
    num: "01",
    eta: "~2 min",
    tone: "lilac",
    icon: ScanLine,
    stampLabel: "Menu",
    title: "Check the menu",
    body: "Photograph your printed menu. Review items Zentro reads, then confirm prices, sizes, and add-ons.",
  },
  {
    num: "02",
    eta: "~3 min",
    tone: "cobalt",
    icon: ChefHat,
    stampLabel: "Order",
    title: "Run a test order",
    body: "Scan a table QR for one drink and one dish. Watch bar and kitchen tickets split cleanly from received to ready.",
  },
  {
    num: "03",
    eta: "~2 min",
    tone: "butter",
    icon: Gift,
    stampLabel: "Reward",
    title: "Try the return visit",
    body: "Pick a reward your staff can explain in one line. Open the guest wallet voucher and scan it once at the counter.",
  },
] as const;

const MERCHANT_FAQ = [
  ["Do guests need an account to order?", "Guests can scan the table QR code and open the menu in their browser without signing in. They can join the loyalty program if they want to earn points and keep rewards."],
  ["What happens if the internet drops during a shift?", "The counter POS can keep billing offline and sync when the connection returns. For an offline shift, plan around counter billing. Live guest order updates depend on connectivity."],
  ["Can one table send items to both the kitchen and bar?", "Yes. Zentro splits an order into kitchen and bar tickets. A toastie goes to the kitchen and a flat white goes to the bar, even when the guest orders both together."],
  ["How does a cashier redeem a reward?", "The guest opens their voucher and presents its QR code or one-time code. Staff confirm redemption at the counter. The same voucher cannot be redeemed twice."],
  ["What can I review after closing?", "Store reports show sales, best sellers, and busy hours. Check which items moved during the rush and use that information when planning the next shift."],
] as const;

/** Custom minimalist monoline editorial illustration: barista pouring coffee & colleague sipping. */
function CafeCoupleIllustration({ count, complete }: { count: number; complete: boolean }) {
  return (
    <div className={`zlaunch-art-frame ${complete ? "is-complete" : ""}`}>
      <div className="zlaunch-art-canvas">
        <img
          src="/landing/first-service-coffee.jpg"
          alt="Minimalist monoline café illustration of a woman barista pouring pour-over coffee and a man happily sipping coffee from a mug"
          width={905}
          height={611}
          loading="lazy"
          className="zlaunch-art-img"
        />

        {/* Delicate rising steam wisps above the pour-over dripper & takeaway cup */}
        <svg className="zlaunch-steam-overlay" viewBox="0 0 300 200" aria-hidden="true">
          <path
            className="zlaunch-steam-a"
            d="M140 132 Q136 122 142 113"
            fill="none"
            stroke="#e06324"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            className="zlaunch-steam-b"
            d="M185 144 Q181 134 187 125"
            fill="none"
            stroke="#184a1b"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            className="zlaunch-steam-a"
            d="M193 146 Q197 137 191 128"
            fill="none"
            stroke="#e06324"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Live Opening Pass Stamp Ribbon anchored smoothly beneath the illustration */}
      <div className="zlaunch-art-dock">
        <div className="zlaunch-dock-stamps" aria-hidden="true">
          {LAUNCH_STEPS.map((step, i) => {
            const stamped = i < count;
            return (
              <span key={step.num} className={`zlaunch-mini-stamp ${stamped ? "is-on" : ""}`}>
                {stamped ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : step.num}
              </span>
            );
          })}
        </div>

        <div className="zlaunch-dock-copy" aria-live="polite">
          {complete ? (
            <div className="zlaunch-ready-row">
              <span>
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Ready for your first service!
              </span>
              <Link
                to="/auth/merchant/signup"
                search={{ redirect: undefined }}
                className="zlaunch-ready-cta"
              >
                Launch free <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <p>
              <strong>{count} of 3 drills stamped</strong> · Complete the checklist on the left
            </p>
          )}
        </div>
      </div>

      {complete &&
        Array.from({ length: 24 }, (_, i) => (
          <i key={i} aria-hidden="true" className="zlaunch-confetti" style={{ "--i": i } as CSSProperties} />
        ))}
    </div>
  );
}

export function LaunchGuide() {
  const { ref, inView } = useLandingInView<HTMLOListElement>(0.12);
  const [done, setDone] = useState<boolean[]>(LAUNCH_STEPS.map(() => false));
  const count = done.filter(Boolean).length;
  const complete = count === LAUNCH_STEPS.length;
  const toggle = (i: number) => setDone((d) => d.map((v, j) => (j === i ? !v : v)));

  return (
    <section id="zt-launch" className="zlaunch" aria-labelledby="zt-launch-title">
      <div className="zlaunch-inner">
        {/* Left Column: Service heading, progress bar, and the 3 interactive service drills */}
        <div className="zlaunch-left">
          <Reveal className="zlaunch-intro">
            <span className="zlaunch-eyebrow">05 / FIRST SERVICE</span>
            <h2 id="zt-launch-title">
              Before your
              <br />
              first service
            </h2>
            <p className="zlaunch-lead">
              Run three quick drills with your team—then open the doors to guests ready to sip, scan, and return.
            </p>
            <div className="zlaunch-meter">
              <div className="zlaunch-meter-track" aria-hidden="true">
                <span style={{ transform: `scaleX(${count / LAUNCH_STEPS.length})` }} />
              </div>
              <span className="zlaunch-meter-text" aria-live="polite">
                {complete ? "3 / 3 · Ready!" : `${count} / 3 complete`}
              </span>
            </div>
          </Reveal>

          <ol ref={ref} className="zlaunch-quests" data-visible={inView}>
            {LAUNCH_STEPS.map((step, i) => {
              const Icon = step.icon;
              const isDone = done[i];
              return (
                <li
                  key={step.title}
                  className={`zlaunch-quest zlaunch-tone-${step.tone} ${isDone ? "is-done" : ""}`}
                  style={{ "--stagger": i } as CSSProperties}
                >
                  <div className="zlaunch-quest-head">
                    <span className="zlaunch-num">{step.num}</span>
                    <div className="zlaunch-quest-meta">
                      <div className="zlaunch-quest-title-row">
                        <h3>{step.title}</h3>
                        <span className="zlaunch-eta">{step.eta}</span>
                      </div>
                      <p>{step.body}</p>
                    </div>
                  </div>

                  <div className="zlaunch-quest-actions">
                    <span className="zlaunch-quest-icon" aria-hidden="true">
                      <Icon className="h-4 w-4" />
                    </span>
                    <button
                      type="button"
                      className="zlaunch-btn"
                      aria-pressed={isDone}
                      onClick={() => toggle(i)}
                    >
                      {isDone ? (
                        <>
                          <Check size={15} aria-hidden="true" /> Stamped
                        </>
                      ) : (
                        <>
                          Mark as done <ArrowRight size={14} aria-hidden="true" />
                        </>
                      )}
                      <span className="sr-only">: {step.title}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Right Column: Cartoon Man & Woman Sipping Coffee at a Cozy Café Table */}
        <div className="zlaunch-right">
          <CafeCoupleIllustration count={count} complete={complete} />
        </div>
      </div>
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
