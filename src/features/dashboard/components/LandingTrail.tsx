import { useEffect, useRef } from "react";
import { PosTerminal } from "./LandingHero";
import { Reveal } from "./LandingReveal";

const STEPS = [
  ["Scan", "Guests open your live menu from the code on the table."],
  ["Prepare", "The kitchen and bar each get their own ticket."],
  ["Return", "Points and vouchers give guests a reason to come back."],
];

export function LandingTrail() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      const progress = (window.innerHeight * 0.85 - box.top) / box.height;
      el.style.setProperty("--draw", String(still ? 1 : Math.min(1, Math.max(0, progress))));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={ref} className="zn-trail">
      <svg viewBox="0 0 1000 1200" preserveAspectRatio="none" aria-hidden>
        <path pathLength={1} d="M180 0 C180 350 500 300 760 280 S1010 520 800 640 S60 620 80 880 S420 1120 640 1200" />
      </svg>
      <div className="zt-wrap">
        <h2 className="zt-heading">Follow one order all the way</h2>
        <div className="zn-steps">
          {STEPS.map(([title, body], i) => (
            <Reveal key={title} delay={i * 120}>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="zn-screen" aria-hidden>
          <div>
            <PosTerminal />
          </div>
        </div>
      </div>
    </section>
  );
}