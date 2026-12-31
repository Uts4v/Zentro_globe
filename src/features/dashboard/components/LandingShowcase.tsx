import { useState, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";

const START = 1420;
const EARN = 22; // sample points per demo order
const SILVER = 1500;
export function LandingShowcase() {
  const [points, setPoints] = useState(START);
  const [device, setDevice] = useState<"mac" | "tablet">("mac");
  const [flipped, setFlipped] = useState(false);
  const silver = points >= SILVER;

  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -14}deg`);
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
  };

  return (
    <section className="zh">
      <div className="zh-bg" aria-hidden>
        {[0, 1].map((layer) => (
          <svg key={layer} viewBox="0 0 2880 600" preserveAspectRatio="none">
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${200 + i * 26} q180 ${-150 + i * 9} 360 0 t360 0 t360 0 t360 0 t360 0 t360 0 t360 0 t360 0`}
              />
            ))}
          </svg>
        ))}
      </div>

      <div className="zh-copy">
        <h1>Every order brings them back</h1>
        <p>Take orders at your counter and reward returning guests, all from one app.</p>
        <div className="zh-row">
          <Link className="zt-button zh-dark" to="/auth/merchant/signup" search={{ redirect: undefined }}>
            Launch your store free
          </Link>
          <Link className="zt-button zh-light" to="/auth/merchant/login" search={{ redirect: undefined }}>
            Merchant sign in
          </Link>
        </div>
        <ul className="zh-row zh-proof">
          <li>No guest app needed</li>
          <li>Billing works offline</li>
          <li>Kitchen and bar tickets split</li>
        </ul>
      </div>

      <div className="zh-row zh-switch" role="group" aria-label="Choose a counter device">
        {(["mac", "tablet"] as const).map((d) => (
          <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>
            {d === "mac" ? "Laptop" : "Tablet"}
          </button>
        ))}
      </div>

      <div className="zh-stage">
        <div className={`zh-device zh-${device}`} aria-hidden>
          <div className="zh-screen">
            <img src="/landing/analytics.png" alt="" width={1923} height={995} />
          </div>
          <div className="zh-base" />
        </div>

        <div className="zh-guest">
          <button
            type="button"
            className={`zh-card ${flipped ? "is-flipped" : ""}`}
            onPointerMove={tilt}
            onClick={() => setFlipped((f) => !f)}
            aria-label={`Sample membership card, ${points} points. Tap to flip.`}
          >
            <span className="zh-face">
              <small>Membership</small>
              <b>Zentro Dev</b>
              <em key={String(silver)}>{silver ? "Silver" : "Bronze"}</em>
              <strong key={points}>{points.toLocaleString("en-US")}</strong>
              <small>{silver ? "Silver unlocked" : `${SILVER - points} pts to Silver`}</small>
              <i><i style={{ width: `${Math.min(100, (points / SILVER) * 100)}%` }} /></i>
            </span>
            <span className="zh-face zh-back">
              <span className="zh-qr" />
              <small>Show this at the counter</small>
            </span>
          </button>
          <button
            type="button"
            className="zt-button zh-dark"
            onClick={() => setPoints((p) => (p >= SILVER ? START : p + EARN))}
          >
            {silver ? "Start demo again" : "Add a demo order"}
          </button>
          <p aria-live="polite">Demo with sample data. Add orders to reach Silver.</p>
        </div>
      </div>
    </section>
  );
}