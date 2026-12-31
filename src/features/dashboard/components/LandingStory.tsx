import { useEffect, useRef, useState } from "react";

const ACTS = [
  {
    when: "8:15 AM · TABLE 12",
    title: "One flat white, please.",
    body: "A guest scans the table QR code, explores your menu, and places an order without waiting.",
    art: "A guest scanning a table QR code",
  },
  {
    when: "8:17 AM · THE BAR",
    title: "Order received. Let's make it.",
    body: "The order appears at the right workstation, so your team knows exactly what to prepare.",
    art: "A drink being prepared at the bar",
  },
  {
    when: "8:40 AM · THE COUNTER",
    title: "Paid, printed, all sorted.",
    body: "Your staff manage the bill, record the payment, and close the order.",
    art: "A receipt being printed at the counter",
  },
  {
    when: "NEXT WEEK · ROUND TWO",
    title: "Your usual? It's waiting.",
    body: "The guest comes back, collects a loyalty reward, and has another reason to choose your restaurant.",
    art: "A loyalty card receiving reward stamps",
  },
];

const ART = [
  <>
    <rect x="160" y="90" width="80" height="150" rx="14" fill="#fff" />
    <path className="zy-scan" d="M170 130H230" stroke="#ff7052" />
    <path d="M180 115h15v15h-15zM205 115h15v15h-15zM180 140h15v15h-15z" />
    <circle className="zy-ping" cx="200" cy="165" r="70" />
  </>,
  <>
    <rect x="90" y="70" width="220" height="90" rx="18" fill="#ff7052" />
    <path d="M110 160V290M290 160V290M80 290H320" />
    <path className="zy-pour" d="M200 188V262" stroke="#7a4a2b" strokeWidth="10" />
    <path d="M165 250h70l-10 40h-50z" fill="#fff" />
  </>,
  <>
    <rect x="90" y="120" width="220" height="130" rx="16" fill="#fff" />
    <path d="M115 150h80M115 175h60" />
    <rect x="215" y="145" width="70" height="80" rx="10" fill="#d8f36a" />
    <path className="zy-receipt" d="M140 120V40l12 8 12-8 12 8 12-8 12 8v72z" fill="#fff" />
  </>,
  <>
    <rect x="70" y="90" width="260" height="160" rx="24" fill="#16382b" />
    {[0, 1, 2, 3, 4].map((i) => (
      <circle
        key={i}
        className="zy-stamp"
        style={{ animationDelay: `${i * 0.18}s` }}
        cx={112 + i * 44}
        cy="190"
        r="17"
        fill="#d8f36a"
      />
    ))}
  </>,
];

export function LandingStory() {
  const ref = useRef<HTMLElement>(null);
  const [act, setAct] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia("(max-width: 800px), (pointer: coarse)");
    let raf = 0;

    const update = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      const distance = Math.max(1, box.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -box.top / distance));
      const next = Math.min(ACTS.length - 1, Math.floor(progress * ACTS.length));
      // With reduced motion, jump between scenes instead of sliding.
      const p = motion.matches || phone.matches ? next / (ACTS.length - 1) : progress;
      el.style.setProperty("--p", String(p));
      setAct(next);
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
    <section ref={ref} className="zy" data-act={act} aria-labelledby="zt-journey-title">
      <div className="zy-pin">
        <header className="zy-intro">
          <span className="zy-eyebrow">A DAY AT YOUR RESTAURANT</span>
          <h2 id="zt-journey-title">One little order. A whole lot handled.</h2>
          <p>Here's what happens when your restaurant runs with Zentro.</p>
        </header>

        <span className="zy-sun" aria-hidden="true" />
        <div className="zy-hills" aria-hidden="true" />

        <div className="zy-world">
          {ACTS.map(({ when, title, body, art }, i) => (
            <article key={when} data-on={i === act}>
              <small>{when}</small>
              <h3>{title}</h3>
              <p>{body}</p>
              <svg viewBox="0 0 400 300" role="img" aria-label={art}>
                {ART[i]}
              </svg>
            </article>
          ))}
        </div>

        <div className="zy-hero" aria-hidden="true">
          <span className="zy-steam" />
          <i />
          <b>{act === 3 ? "♥" : "‿"}</b>
        </div>

        <div className="zy-road" aria-hidden="true" />

        <div className="zy-progress" aria-hidden="true">
          {ACTS.map(({ when }, i) => (
            <span key={when} className="zy-progress-track" data-active={i === act}>
              <i />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export default LandingStory;