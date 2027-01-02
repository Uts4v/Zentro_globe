import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import "./landing-story.css";

interface StoryCardData {
  id: string;
  step: string;
  navLabel: string;
  tag: string;
  title: string;
  caption: string;
  flow: readonly [string, string, string];
  theme: "ivory" | "sage" | "lilac" | "sand";
  cardAccent: "burgundy" | "forest" | "sapphire" | "teal";
  pillColor: string;
  phoneHeader: string;
  phoneSub: string;
  phoneRows: readonly [string, string];
  floatLabel: string;
  floatValue: string;
  floatIcon: string;
  floatTone: "sunset" | "lime" | "paper" | "cream";
}

const CARDS: readonly StoryCardData[] = [
  {
    id: "story-scan",
    step: "01",
    navLabel: "Scan",
    tag: "01 · TABLE QR",
    title: "Scan & order in seconds",
    caption: "Zero app download. Straight from the seat.",
    flow: ["Scan QR", "Tap Menu", "Order Sent"],
    theme: "ivory",
    cardAccent: "burgundy",
    pillColor: "#f07418",
    phoneHeader: "TABLE 12",
    phoneSub: "Live Menu",
    phoneRows: ["Flat White · Rs 180", "Croissant · Rs 160"],
    floatLabel: "Order Sent",
    floatValue: "Table 12 · Live",
    floatIcon: "✓",
    floatTone: "sunset",
  },
  {
    id: "story-kitchen",
    step: "02",
    navLabel: "Kitchen",
    tag: "02 · BAR & KITCHEN",
    title: "Kitchen & bar auto-split",
    caption: "Each station prints only its own items.",
    flow: ["1 Order", "Bar + Kitchen", "Ready ✓"],
    theme: "sage",
    cardAccent: "forest",
    pillColor: "#1fa366",
    phoneHeader: "LIVE KOT",
    phoneSub: "Auto-Routed",
    phoneRows: ["Bar · Flat White", "Kitchen · Croissant"],
    floatLabel: "Bar KOT #42",
    floatValue: "Ready to serve",
    floatIcon: "⚡",
    floatTone: "lime",
  },
  {
    id: "story-pay",
    step: "03",
    navLabel: "Pay",
    tag: "03 · COUNTER POS",
    title: "Pay & print in one tap",
    caption: "QR, cash, or split bill—receipt & points auto-fire.",
    flow: ["QR / Split", "80mm Print", "+25 pts ★"],
    theme: "lilac",
    cardAccent: "sapphire",
    pillColor: "#2665d6",
    phoneHeader: "RS 340",
    phoneSub: "Counter POS",
    phoneRows: ["QR Pay · Verified", "80mm · Printed"],
    floatLabel: "ZENTRO POS",
    floatValue: "Paid · +25 pts",
    floatIcon: "✓",
    floatTone: "paper",
  },
  {
    id: "story-loyalty",
    step: "04",
    navLabel: "Loyalty",
    tag: "04 · DIGITAL REWARDS",
    title: "Stamps that bring them back",
    caption: "Auto-stamped every visit. Zero lost paper cards.",
    flow: ["Every Visit", "Auto Stamp", "Free Cup"],
    theme: "sand",
    cardAccent: "teal",
    pillColor: "#e36d1f",
    phoneHeader: "8 / 8",
    phoneSub: "Zentro Loyalty",
    phoneRows: ["Collect · Enjoy", "Free Coffee · Ready"],
    floatLabel: "Reward Ready",
    floatValue: "Redeem at Counter",
    floatIcon: "★",
    floatTone: "cream",
  },
];

function FloatingCharm({ variant }: { variant: StoryCardData["cardAccent"] }) {
  if (variant === "burgundy") {
    return (
      <svg className="zdeck-charm-svg" viewBox="0 0 96 108" aria-hidden="true">
        <defs>
          <radialGradient id="zdCherry" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#ff7466" />
            <stop offset="38%" stopColor="#e21f26" />
            <stop offset="82%" stopColor="#990913" />
            <stop offset="100%" stopColor="#69040b" />
          </radialGradient>
        </defs>
        <path
          d="M52 54 C52 34 62 18 74 10"
          fill="none"
          stroke="#991b1b"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <ellipse cx="48" cy="70" rx="28" ry="26" fill="url(#zdCherry)" />
        <ellipse cx="37" cy="59" rx="7" ry="11" fill="rgba(255,255,255,0.52)" transform="rotate(-24 37 59)" />
        <circle cx="44" cy="52" r="2.8" fill="rgba(255,255,255,0.85)" />
      </svg>
    );
  }

  if (variant === "forest") {
    return (
      <svg className="zdeck-charm-svg" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <radialGradient id="zdBell" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#ecff8a" />
            <stop offset="45%" stopColor="#86d63c" />
            <stop offset="100%" stopColor="#1b6b3a" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="24" r="6.5" fill="#16522e" />
        <path d="M18 66 C18 40 31 28 48 28 C65 28 78 40 78 66 Z" fill="url(#zdBell)" />
        <rect x="13" y="65" width="70" height="10" rx="5" fill="#0d3130" />
        <path d="M31 46 C35 38 42 35 48 35" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === "sapphire") {
    return (
      <svg className="zdeck-charm-svg" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <radialGradient id="zdCoin" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#fff4b8" />
            <stop offset="45%" stopColor="#ffae2b" />
            <stop offset="100%" stopColor="#c45109" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="32" fill="url(#zdCoin)" />
        <circle cx="48" cy="48" r="24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" />
        <path
          d="M48 32 l4.6 9.5 10.4 1.5 -7.5 7.3 1.8 10.4 -9.3 -4.9 -9.3 4.9 1.8 -10.4 -7.5 -7.3 10.4 -1.5 z"
          fill="#fffdf5"
        />
      </svg>
    );
  }

  return (
    <svg className="zdeck-charm-svg" viewBox="0 0 108 92" aria-hidden="true">
      <defs>
        <radialGradient id="zdCloche" cx="36%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffc374" />
          <stop offset="42%" stopColor="#eb721c" />
          <stop offset="100%" stopColor="#9e3908" />
        </radialGradient>
      </defs>
      <circle cx="54" cy="20" r="7" fill="#c74e0c" />
      <path d="M16 62 C18 35 34 24 54 24 C74 24 90 35 92 62 Z" fill="url(#zdCloche)" />
      <ellipse cx="54" cy="64" rx="42" ry="8" fill="#8f3206" />
      <path d="M35 42 C41 34 49 31 58 31" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

function PillIcons({ variant }: { variant: StoryCardData["cardAccent"] }) {
  if (variant === "burgundy") {
    return (
      <>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="6" height="6" rx="1" />
            <rect x="14" y="4" width="6" height="6" rx="1" />
            <rect x="4" y="14" width="6" height="6" rx="1" />
            <path d="M14 14h2v2h-2zm4 4h2v2h-2zm0-4h2m-4 4h2" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
            <path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8z" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </>
    );
  }

  if (variant === "forest") {
    return (
      <>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 1-5 1-7z" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
          </svg>
        </span>
      </>
    );
  }

  if (variant === "sapphire") {
    return (
      <>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="6" width="18" height="12" rx="2.5" />
            <path d="M3 10h18" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9V4h12v5M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="6" />
          </svg>
        </span>
        <span className="zdeck-badge-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </>
    );
  }

  return (
    <>
      <span className="zdeck-badge-circle" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1 6-5.2-2.8-5.2 2.8 1-6-4.4-4.2 6-.8z" />
        </svg>
      </span>
      <span className="zdeck-badge-circle" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
          <path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8z" />
        </svg>
      </span>
      <span className="zdeck-badge-circle" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M12 10v10M4 14h16M12 10H8a2 2 0 1 1 2-2c1 0 2 2 2 2zm0 0h4a2 2 0 1 0-2-2c-1 0-2 2-2 2z" />
        </svg>
      </span>
    </>
  );
}

function PhoneTopGraphic({ variant }: { variant: StoryCardData["cardAccent"] }) {
  if (variant === "burgundy") {
    return (
      <div className="zdeck-phone-avatar" aria-hidden="true">
        <svg viewBox="0 0 120 96">
          <circle cx="60" cy="48" r="34" fill="#f7e8d6" />
          <circle cx="60" cy="48" r="26" fill="#7c4521" />
          <path d="M46 48 C52 34 68 34 74 48 C68 60 52 60 46 48 Z" fill="#f7e8d6" opacity="0.92" />
          <circle cx="60" cy="48" r="6" fill="#7c4521" />
        </svg>
      </div>
    );
  }
  if (variant === "forest") {
    return (
      <div className="zdeck-phone-avatar" aria-hidden="true">
        <svg viewBox="0 0 120 96">
          <rect x="14" y="18" width="40" height="58" rx="10" fill="#d2e823" />
          <rect x="22" y="30" width="24" height="5" rx="2.5" fill="#0d3130" />
          <rect x="22" y="42" width="18" height="4" rx="2" fill="#0d3130" opacity="0.55" />
          <rect x="66" y="18" width="40" height="58" rx="10" fill="#ffffff" />
          <rect x="74" y="30" width="24" height="5" rx="2.5" fill="#e36d1f" />
          <rect x="74" y="42" width="20" height="4" rx="2" fill="#0d3130" opacity="0.4" />
        </svg>
      </div>
    );
  }
  if (variant === "sapphire") {
    return (
      <div className="zdeck-phone-avatar" aria-hidden="true">
        <svg viewBox="0 0 120 96">
          <rect x="24" y="16" width="72" height="64" rx="14" fill="#ffffff" />
          <rect x="35" y="28" width="20" height="20" rx="4" fill="#14274e" />
          <rect x="40" y="33" width="10" height="10" rx="2" fill="#d2e823" />
          <rect x="63" y="29" width="22" height="6" rx="3" fill="#2665d6" />
          <rect x="63" y="41" width="16" height="5" rx="2.5" fill="#94a3b8" />
          <rect x="35" y="57" width="50" height="12" rx="6" fill="#16a34a" />
        </svg>
      </div>
    );
  }
  return (
    <div className="zdeck-phone-avatar" aria-hidden="true">
      <svg viewBox="0 0 120 96">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={14 + i * 24} y="24" width="20" height="20" rx="6" fill="#f8efe1" />
        ))}
        {[0, 1, 2].map((i) => (
          <rect key={i} x={14 + i * 24} y="50" width="20" height="20" rx="6" fill="#f8efe1" />
        ))}
        <rect x="86" y="50" width="20" height="20" rx="6" fill="#e36d1f" />
      </svg>
    </div>
  );
}

export function LandingStory() {
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const sentinelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  // Single lightweight IntersectionObserver — ZERO scroll listeners, ZERO per-frame layout work.
  useEffect(() => {
    const nodes = cardRefs.current.filter((n): n is HTMLElement => n !== null);
    if (nodes.length === 0 || typeof IntersectionObserver === "undefined") return;

    const visible = new Set<number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.index);
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) {
            visible.add(idx);
          } else {
            visible.delete(idx);
          }
        }
        if (visible.size > 0) {
          const topVisible = Math.max(...visible);
          setActiveIndex((prev) => (prev === topVisible ? prev : topVisible));
        }
      },
      {
        rootMargin: "-14% 0px -36% 0px",
        threshold: 0.15,
      },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const jumpToCard = useCallback((idx: number) => {
    const sentinel = sentinelRefs.current[idx];
    if (!sentinel) return;
    const top = sentinel.getBoundingClientRect().top + window.scrollY - (84 + idx * 18);
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, []);

  return (
    <section className="zdeck" aria-labelledby="zdeck-heading">
      <div className="zdeck-inner">
        <header className="zdeck-header">
          <span className="zdeck-eyebrow">HOW ZENTRO WORKS</span>
          <h2 id="zdeck-heading">One order. Four steps.</h2>
          <nav className="zdeck-nav" aria-label="Order journey cards">
            {CARDS.map((card, i) => (
              <button
                key={card.id}
                type="button"
                className="zdeck-nav-pill"
                aria-current={i === activeIndex ? "step" : undefined}
                onClick={() => jumpToCard(i)}
              >
                <span className="zdeck-nav-num">{card.step}</span>
                <span>{card.navLabel}</span>
              </button>
            ))}
          </nav>
        </header>

        <div className="zdeck-stack">
          {CARDS.map((card, i) => {
            const depth = Math.max(0, activeIndex - i);
            const isActive = i === activeIndex;

            return (
              <Fragment key={card.id}>
                <div
                  ref={(el) => {
                    sentinelRefs.current[i] = el;
                  }}
                  className="zdeck-sentinel"
                  aria-hidden="true"
                />
                <article
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  data-index={i}
                  data-active={isActive}
                  data-depth={Math.min(3, depth)}
                  className={`zdeck-card zdeck-theme-${card.theme}`}
                  style={{ "--zdeck-i": i, zIndex: i + 1 } as CSSProperties}
                >
                  {/* Left: Linktree-style 3D tilted floating card with breakout widgets */}
                  <div className="zdeck-visual">
                    <div className="zdeck-stage">
                      <div className="zdeck-charm">
                        <FloatingCharm variant={card.cardAccent} />
                      </div>

                      <div className={`zdeck-phone zdeck-accent-${card.cardAccent}`}>
                        <span className="zdeck-phone-chip">{card.phoneSub}</span>
                        <PhoneTopGraphic variant={card.cardAccent} />
                        <strong className="zdeck-phone-title">{card.phoneHeader}</strong>
                        <div className="zdeck-phone-pills">
                          {card.phoneRows.map((row) => (
                            <span key={row} className="zdeck-phone-row">
                              <i className="zdeck-row-dot" aria-hidden="true" />
                              {row}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className={`zdeck-float-card zdeck-float-${card.floatTone}`}>
                        <span className="zdeck-float-badge" aria-hidden="true">
                          {card.floatIcon}
                        </span>
                        <span className="zdeck-float-kicker">{card.floatLabel}</span>
                        <strong>{card.floatValue}</strong>
                      </div>

                      <div
                        className="zdeck-badge-rail"
                        style={{ "--zdeck-pill": card.pillColor } as CSSProperties}
                      >
                        <PillIcons variant={card.cardAccent} />
                      </div>
                    </div>
                  </div>

                  {/* Right: Minimal headline + visual 3-step micro-infographic */}
                  <div className="zdeck-copy">
                    <span className="zdeck-step-tag">{card.tag}</span>
                    <h3>{card.title}</h3>
                    <div className="zdeck-flow" aria-label="Step flow">
                      {card.flow.map((node, idx) => (
                        <Fragment key={node}>
                          <span className="zdeck-flow-chip">{node}</span>
                          {idx < card.flow.length - 1 && (
                            <span className="zdeck-flow-arrow" aria-hidden="true">
                              →
                            </span>
                          )}
                        </Fragment>
                      ))}
                    </div>
                    <p>{card.caption}</p>
                  </div>
                </article>
              </Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default LandingStory;
