import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Coffee, Gift } from "lucide-react";
import "./landing-punch.css";

const TOTAL = 8;

function snap() {
  try {
    const audio = new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(220, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, audio.currentTime + 0.08);
    gain.gain.setValueAtTime(0.12, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
    osc.connect(gain).connect(audio.destination);
    osc.onended = () => void audio.close();
    osc.start();
    osc.stop(audio.currentTime + 0.1);
  } catch {
    // Sound is optional.
  }
}

export function LandingPunch() {
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  const full = count === TOTAL;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const punch = () => {
    if (busy) return;
    if (full) return setCount(0);
    setBusy(true);
    timers.current = [
      window.setTimeout(() => {
        snap();
        setCount((c) => c + 1);
      }, 330),
      window.setTimeout(() => setBusy(false), 750),
    ];
  };

  return (
    <section className="pc" aria-labelledby="pc-title">
      <h2 id="pc-title">Get a real punch out of loyalty</h2>
      <p>Tap to punch the card. Fill all eight to unlock the sample reward.</p>

      <div className={`pc-card ${full ? "is-full" : ""}`}>
        <header>
          <b>Coffee card</b>
          <span>{count} / {TOTAL}</span>
        </header>
        <ol aria-hidden>
          {Array.from({ length: TOTAL }, (_, i) => (
            <li key={i} className={i < count ? "is-punched" : ""}>
              {i === TOTAL - 1 ? <Gift size={24} /> : <Coffee size={24} />}
              {i < count && <i className="pc-chad" />}
              {busy && !full && i === count && <span className="pc-tool" />}
              {busy && i === count - 1 && <span className="pc-tool is-leaving" />}
            </li>
          ))}
        </ol>
        {full && <strong className="pc-stamp">Free coffee</strong>}
        {full &&
          Array.from({ length: 20 }, (_, i) => (
            <em key={i} aria-hidden className="pc-bean" style={{ "--a": `${i * 18}deg` } as CSSProperties} />
          ))}
      </div>

      <button type="button" onClick={punch} disabled={busy}>
        {full ? "Start a new card" : "Punch my card"}
      </button>
      <p className="pc-status" aria-live="polite">
        {full ? "Card full. Free coffee unlocked." : `${TOTAL - count} punches to go`}
      </p>
    </section>
  );
}