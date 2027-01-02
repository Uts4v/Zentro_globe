import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { RotateCcw, Sparkles, Volume2, VolumeX } from "lucide-react";
import "./landing-punch.css";

const TOTAL = 8;

const ZENTRO_Z_PATH =
  "M3251 6529 c-109 -12 -298 -55 -379 -85 -303 -114 -510 -317 -572 -560 -24 -93 -26 -244 -5 -324 51 -193 191 -331 381 -376 90 -21 265 -14 343 13 30 11 56 24 58 30 2 5 -16 18 -40 27 -102 39 -178 147 -199 283 -9 55 -8 88 5 163 22 132 74 234 173 339 128 136 275 218 479 266 226 54 455 52 855 -6 113 -16 242 -35 288 -41 45 -6 82 -14 82 -17 0 -8 -60 -80 -776 -926 -323 -382 -1168 -1380 -1477 -1744 -147 -174 -266 -323 -265 -331 5 -27 48 -22 131 13 117 50 304 105 435 128 140 23 392 26 532 4 293 -44 555 -144 945 -360 587 -325 881 -428 1319 -465 214 -18 479 12 675 77 104 34 268 113 354 170 96 63 234 197 296 288 82 118 60 155 -41 69 -198 -170 -443 -266 -725 -283 -359 -21 -655 54 -1168 299 -739 352 -1040 440 -1506 440 -82 0 -149 3 -149 6 0 12 150 192 515 619 94 110 297 349 450 530 154 182 405 479 560 660 154 182 357 422 450 535 93 113 209 252 258 309 79 92 87 105 74 119 -14 13 -28 13 -129 -4 -88 -15 -164 -19 -348 -18 -252 0 -322 7 -715 69 -439 70 -593 87 -845 90 -129 2 -273 -1 -319 -6z";

/** Layered physical paper-punch snap with ascending musical pitch per stamp. */
function playPunchSound(stepIndex: number) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Crisp mechanical punch body thump
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = "triangle";
    bodyOsc.frequency.setValueAtTime(190 + stepIndex * 18, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
    bodyGain.gain.setValueAtTime(0.22, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    bodyOsc.connect(bodyGain).connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.1);

    // 2. Short filtered paper-cut snap (white noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(2200, now);
    bandpass.Q.setValueAtTime(1.4, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    noise.connect(bandpass).connect(noiseGain).connect(ctx.destination);
    noise.start(now);

    // 3. Bright subtle confirmation ping that climbs as the card fills
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
    ping.type = "sine";
    ping.frequency.setValueAtTime(scale[stepIndex % scale.length], now + 0.02);
    pingGain.gain.setValueAtTime(0.06, now + 0.02);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    ping.connect(pingGain).connect(ctx.destination);
    ping.start(now + 0.02);
    ping.stop(now + 0.19);
    ping.onended = () => void ctx.close();
  } catch {
    // Sound is optional.
  }
}

/** Celebratory ascending chime chord when all 8 punches unlock the free reward. */
function playRewardFanfare() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.44);
      if (idx === notes.length - 1) osc.onended = () => void ctx.close();
    });
  } catch {
    // Sound is optional.
  }
}

/** Exact steaming coffee cup icon matching the loyalty card illustration. */
function SteamingCupIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      {/* Three gentle steam wisps */}
      <path
        d="M17.5 16.5c0-2.2 1.4-2.8 1.4-5M22.5 15.5c0-2.6 1.5-3.2 1.5-5.8M27.5 16.5c0-2.2 1.4-2.8 1.4-5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Cup body */}
      <path
        d="M12.5 21.5h20.5v6.8c0 5.6-4.5 10.2-10.25 10.2S12.5 33.9 12.5 28.3v-6.8Z"
        fill="currentColor"
      />
      {/* Cup handle */}
      <path
        d="M32.5 23.8h2.6a4.1 4.1 0 0 1 0 8.2h-2.8"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Saucer */}
      <path
        d="M14 40.5h17.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Peeking 3D takeaway coffee-cup mascot sitting physically BEHIND the top edge of the card. */
function PeekingMascotCup({
  excited,
  celebrating,
}: {
  excited: boolean;
  celebrating: boolean;
}) {
  return (
    <div
      className={`pc-mascot ${excited ? "is-excited" : ""} ${celebrating ? "is-celebrating" : ""}`}
      aria-hidden="true"
    >
      {/* Animated reaction marks above lid */}
      <svg className="pc-mascot-sparks" viewBox="0 0 70 46" fill="none">
        <path d="M14 36 L6 23" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M30 28 L27 11" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M47 30 L52 15" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
      </svg>

      {/* Shaded 3D coffee-cup body peeking behind top edge */}
      <svg className="pc-mascot-cup" viewBox="0 0 130 116" fill="none">
        <defs>
          <linearGradient id="pcCupBody" x1="16" y1="36" x2="108" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f5e6d2" />
            <stop offset="55%" stopColor="#e5ccb0" />
            <stop offset="100%" stopColor="#bfa07e" />
          </linearGradient>
          <linearGradient id="pcCupLid" x1="10" y1="10" x2="112" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#354643" />
            <stop offset="42%" stopColor="#172422" />
            <stop offset="100%" stopColor="#091110" />
          </linearGradient>
        </defs>
        {/* Cup body extends slightly lower so jumping never reveals a gap */}
        <path
          d="M24 44 L104 34 L114 114 L26 114 Z"
          fill="url(#pcCupBody)"
          stroke="#0d2624"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Cup left shading curve */}
        <path d="M24 44 L42 42 L48 114 L26 114 Z" fill="rgba(13, 38, 36, 0.14)" />
        {/* Lid rim */}
        <rect
          x="10"
          y="29"
          width="105"
          height="17"
          rx="8"
          transform="rotate(-11 10 29)"
          fill="url(#pcCupLid)"
          stroke="#081211"
          strokeWidth="2.2"
        />
        {/* Lid top cap */}
        <path
          d="M24 27 C27 14 48 6 70 4 C92 2 103 10 106 18 L24 27 Z"
          fill="url(#pcCupLid)"
          stroke="#081211"
          strokeWidth="2.2"
        />
        {/* Specular highlight on lid */}
        <path
          d="M34 19 C49 12 72 9 91 11"
          stroke="rgba(255,255,255,0.38)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Expressive eyes — blink naturally, widen on punch, curve happily on reward! */}
        {celebrating ? (
          <g stroke="#0d2624" strokeWidth="4.2" strokeLinecap="round" fill="none">
            <path d="M51 74 Q58 63 65 73" />
            <path d="M74 71 Q81 60 88 70" />
          </g>
        ) : (
          <g className="pc-mascot-eyes">
            <ellipse
              cx="59"
              cy="72"
              rx="6.5"
              ry={excited ? "12" : "10.5"}
              fill="#0d2624"
              transform="rotate(-7 59 72)"
            />
            <ellipse
              cx="79"
              cy="69"
              rx="6.5"
              ry={excited ? "12" : "10.5"}
              fill="#0d2624"
              transform="rotate(-7 79 69)"
            />
            <circle cx="57" cy="68" r="2.2" fill="#ffffff" />
            <circle cx="77" cy="65" r="2.2" fill="#ffffff" />
          </g>
        )}
      </svg>
    </div>
  );
}

/** Cute 4-fingered cartoon hand gripping OVER the front top edge of the card. */
function PeekingMascotHand({ excited }: { excited: boolean }) {
  return (
    <svg
      className={`pc-mascot-hand ${excited ? "is-excited" : ""}`}
      viewBox="0 0 68 50"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pcHandFill" x1="6" y1="4" x2="62" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8ecdc" />
          <stop offset="100%" stopColor="#d8be9e" />
        </linearGradient>
      </defs>
      <path
        d="M12 10 C12 4 23 4 24 10 L25 36 C25 42 14 43 13 37 Z"
        fill="url(#pcHandFill)"
        stroke="#0d2624"
        strokeWidth="2.6"
      />
      <path
        d="M24 8 C24 2 36 2 37 8 L38 38 C38 44 26 44 25 38 Z"
        fill="url(#pcHandFill)"
        stroke="#0d2624"
        strokeWidth="2.6"
      />
      <path
        d="M37 10 C37 4 49 4 50 10 L50 36 C50 42 38 42 38 36 Z"
        fill="url(#pcHandFill)"
        stroke="#0d2624"
        strokeWidth="2.6"
      />
      <path
        d="M49 14 C49 9 59 9 60 15 L59 32 C59 38 49 38 49 32 Z"
        fill="url(#pcHandFill)"
        stroke="#0d2624"
        strokeWidth="2.6"
      />
    </svg>
  );
}

/** Glossy 3D burnt-orange cloche / serving dome hovering over the top-right corner. */
function FloatingCloche({
  bobbing,
  lifted,
}: {
  bobbing: boolean;
  lifted: boolean;
}) {
  return (
    <div
      className={`pc-cloche ${bobbing ? "is-bobbing" : ""} ${lifted ? "is-lifted" : ""}`}
      aria-hidden="true"
    >
      {/* Playful dark-teal motion lines beside the dome */}
      <svg className="pc-cloche-lines" viewBox="0 0 46 46" fill="none">
        <path d="M12 24 L26 8" stroke="#0d3130" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 34 L38 22" stroke="#0d3130" strokeWidth="4" strokeLinecap="round" />
      </svg>

      {/* Glossy 3D serving dome */}
      <svg className="pc-cloche-svg" viewBox="0 0 210 150" fill="none">
        <defs>
          <radialGradient id="pcDomeGrad" cx="62%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#ffac5c" />
            <stop offset="32%" stopColor="#e86c1c" />
            <stop offset="78%" stopColor="#c44a0c" />
            <stop offset="100%" stopColor="#852d05" />
          </radialGradient>
          <linearGradient id="pcDomeInside" x1="20" y1="88" x2="180" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3c1303" />
            <stop offset="55%" stopColor="#692307" />
            <stop offset="100%" stopColor="#260b01" />
          </linearGradient>
          <radialGradient id="pcKnobGrad" cx="40%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffc585" />
            <stop offset="55%" stopColor="#e36414" />
            <stop offset="100%" stopColor="#7f2b05" />
          </radialGradient>
        </defs>

        {/* Top knob */}
        <ellipse cx="132" cy="23" rx="14" ry="10.5" transform="rotate(24 132 23)" fill="url(#pcKnobGrad)" />
        {/* Main dome */}
        <path
          d="M22 65 C44 16 108 6 154 32 C192 54 198 92 184 128 L22 65 Z"
          fill="url(#pcDomeGrad)"
        />
        {/* Crisp curved specular shine */}
        <path
          d="M116 33 C142 42 162 60 172 86"
          stroke="rgba(255, 240, 218, 0.58)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M68 35 C82 30 96 29 108 31"
          stroke="rgba(255, 240, 218, 0.42)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Flared outer lip */}
        <ellipse
          cx="102"
          cy="97"
          rx="91"
          ry="24"
          transform="rotate(24 102 97)"
          fill="#c94f10"
          stroke="#ff9e4a"
          strokeWidth="2"
        />
        {/* Deep dark underside of the lifted dome */}
        <ellipse
          cx="100"
          cy="101"
          rx="80"
          ry="18"
          transform="rotate(24 100 101)"
          fill="url(#pcDomeInside)"
        />
      </svg>

      {/* Golden celebration glow radiating under the dome when 8/8 unlocks */}
      {lifted && <span className="pc-cloche-glow" />}
    </div>
  );
}

/** Organic wavy scalloped deep-teal reward seal with white gift icon & orange rays. */
function RewardSeal({ progress, unlocked }: { progress: number; unlocked: boolean }) {
  return (
    <div
      className={`pc-reward-seal ${unlocked ? "is-unlocked" : ""}`}
      style={{ "--prog": progress } as CSSProperties}
    >
      {/* 3 signature burnt-orange celebration rays on upper-right */}
      <svg className="pc-seal-rays" viewBox="0 0 60 54" fill="none" aria-hidden="true">
        <path d="M12 24 L17 7" stroke="#e36d1f" strokeWidth="6" strokeLinecap="round" />
        <path d="M27 32 L44 18" stroke="#e36d1f" strokeWidth="6" strokeLinecap="round" />
        <path d="M33 44 L51 42" stroke="#e36d1f" strokeWidth="5.5" strokeLinecap="round" />
      </svg>

      {/* Crisp artistic scalloped collector wax/foil medallion */}
      <svg className="pc-seal-blob" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path
          d="M60 7 C71 7 77 15 86 19 C96 23 106 25 109 36 C112 46 108 55 111 65 C114 75 112 87 103 93 C94 99 84 97 75 103 C67 109 59 115 48 112 C38 109 34 99 24 95 C14 91 7 84 8 73 C9 62 15 54 13 43 C11 32 16 21 26 17 C36 13 49 7 60 7 Z"
          fill={unlocked ? "#d95d24" : "#0d3130"}
          stroke="#e0a64b"
          strokeWidth="2"
        />
        <circle
          cx="60"
          cy="60"
          r="39"
          fill="none"
          stroke="#e0a64b"
          strokeWidth="1.2"
          strokeDasharray="3 4"
          opacity="0.82"
        />
      </svg>

      {/* Crisp white gift box icon matching the reference artwork */}
      <svg className="pc-seal-gift" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="8" y="18" width="32" height="7" rx="2" stroke="currentColor" strokeWidth="2.8" />
        <path d="M12 25v14a2.5 2.5 0 0 0 2.5 2.5h19A2.5 2.5 0 0 0 36 39V25" stroke="currentColor" strokeWidth="2.8" />
        <path d="M24 18v23.5" stroke="currentColor" strokeWidth="2.8" />
        <path
          d="M24 18h-6.5a4.5 4.5 0 1 1 0-9c4.2 0 6.5 5 6.5 9Zm0 0h6.5a4.5 4.5 0 1 0 0-9c-4.2 0-6.5 5-6.5 9Z"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function LandingPunch() {
  const [punched, setPunched] = useState<boolean[]>(() => Array(TOTAL).fill(false));
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "pressing" | "impact" | "lifting">("idle");
  const [justPunchedSlot, setJustPunchedSlot] = useState<number | null>(null);
  const [recoilKey, setRecoilKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const [resetting, setResetting] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const count = punched.filter(Boolean).length;
  const full = count === TOTAL;
  const busy = phase !== "idle" || resetting;

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const triggerPunchAt = useCallback(
    (targetIndex?: number) => {
      if (busy) return;

      if (full) {
        setResetting(true);
        timers.current = [
          window.setTimeout(() => {
            setPunched(Array(TOTAL).fill(false));
            setJustPunchedSlot(null);
            setActiveSlot(null);
          }, 220),
          window.setTimeout(() => setResetting(false), 520),
        ];
        return;
      }

      const slot =
        typeof targetIndex === "number" && !punched[targetIndex]
          ? targetIndex
          : punched.findIndex((v) => !v);
      if (slot === -1) return;

      const nextCount = count + 1;
      setActiveSlot(slot);
      setPhase("pressing");

      timers.current = [
        // Exact impact moment (175ms): punch cuts through paper, card recoils, sound & sparks fire
        window.setTimeout(() => {
          if (!muted) {
            playPunchSound(nextCount - 1);
            if (nextCount === TOTAL) {
              window.setTimeout(playRewardFanfare, 140);
            }
          }
          setPhase("impact");
          setRecoilKey((k) => k + 1);
          setJustPunchedSlot(slot);
          setPunched((prev) => prev.map((v, i) => (i === slot ? true : v)));
        }, 175),
        // Punch tool springs back up cleanly
        window.setTimeout(() => {
          setPhase("lifting");
        }, 290),
        // Ready for next rapid tap!
        window.setTimeout(() => {
          setPhase("idle");
          setActiveSlot(null);
        }, 440),
      ];
    },
    [busy, count, full, muted, punched],
  );

  // Subtle desktop 3D depth parallax matching the floating artwork feel
  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--mx", String(nx));
    el.style.setProperty("--my", String(ny));
  };

  const handleStagePointerLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--mx", "0");
    el.style.setProperty("--my", "0");
  };

  const isImpact = phase === "impact";

  return (
    <section className="pc" aria-labelledby="pc-title">
      <div className="pc-layout">
        {/* Left Column: Bold Linktree-style editorial pitch, progress meter & tactile controls */}
        <div className="pc-copy">
          <span className="pc-eyebrow">INTERACTIVE LOYALTY</span>
          <h2 id="pc-title">
            Get a real punch out of <span>loyalty.</span>
          </h2>
          <div className="pc-flow" aria-label="How digital punch cards work">
            <span>1. Tap cup</span>
            <i aria-hidden="true">→</i>
            <span>2. Collect 8</span>
            <i aria-hidden="true">→</i>
            <span>3. Free reward</span>
          </div>

          <div className="pc-meter" aria-live="polite">
            <div className="pc-meter-top">
              <span>
                {full
                  ? "Reward unlocked at the counter!"
                  : count === 0
                    ? "8 punches to unlock a free coffee"
                    : `${count} of ${TOTAL} stamped`}
              </span>
              <strong>
                {full ? "8 / 8 ✓" : `${TOTAL - count} left`}
              </strong>
            </div>
            <div className="pc-meter-track" aria-hidden="true">
              <span style={{ transform: `scaleX(${count / TOTAL})` }} />
            </div>
          </div>

          <div className="pc-controls">
            <button
              type="button"
              className={`pc-cta ${full ? "is-full" : ""}`}
              onClick={() => triggerPunchAt()}
              disabled={busy}
            >
              {full ? (
                <>
                  <RotateCcw size={18} aria-hidden="true" />
                  <span>Start a new card</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} aria-hidden="true" />
                  <span>Punch my card</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="pc-mute-btn"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute punch sound effects" : "Mute punch sound effects"}
              title={muted ? "Sound off" : "Sound on"}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </div>

        {/* Right Column: Unobstructed 3D Claymorphic Card Stage */}
        <div
          ref={stageRef}
          className={`pc-stage ${full ? "is-full" : ""} ${resetting ? "is-resetting" : ""}`}
          onPointerMove={handleStagePointerMove}
          onPointerLeave={handleStagePointerLeave}
        >
          {/* Main Card Stack + Floating Mascot & Cloche */}
          <div
            key={recoilKey > 0 ? undefined : "card-wrap"}
            className={`pc-stack ${isImpact ? "is-recoiling" : ""}`}
          >
            {/* Peeking 3D coffee cup mascot physically BEHIND top-left edge */}
            <PeekingMascotCup excited={isImpact || phase === "pressing"} celebrating={full} />

            {/* Floating glossy 3D burnt-orange cloche hovering top-right */}
            <FloatingCloche bobbing={isImpact} lifted={full} />

            {/* Stacked deep-teal back card with burnt-orange rim peeking underneath */}
            <div className="pc-back-card" aria-hidden="true" />

            {/* Primary Artistic Letterpress & Gold-Foil Loyalty Card */}
            <div className="pc-card">
              {/* Cute 4-fingered hand gripping OVER the front top edge of the card */}
              <PeekingMascotHand excited={isImpact || phase === "pressing"} />
              {/* Fine cotton paper grain texture */}
              <div className="pc-card-grain" aria-hidden="true" />
              {/* Subtle metallic foil glint gliding smoothly on cursor hover */}
              <div className="pc-card-sheen" aria-hidden="true" />
              {/* Delicate gold-foil inner editorial frame */}
              <div className="pc-foil-frame" aria-hidden="true" />

              {/* Artistic deep-teal bottom wave + fine gold-foil botanical coffee leaves */}
              <svg
                className="pc-card-wave"
                viewBox="0 0 640 160"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M255 160 C330 108 424 84 522 88 C580 90 618 72 640 48 L640 160 Z"
                  fill="#0d3130"
                />
                <path
                  d="M255 160 C330 108 424 84 522 88 C580 90 618 72 640 48"
                  fill="none"
                  stroke="#e0a64b"
                  strokeWidth="2"
                />
                {/* Fine-line gold botanical coffee sprig */}
                <path
                  d="M358 148 C410 124 472 114 536 116"
                  fill="none"
                  stroke="#e0a64b"
                  strokeWidth="1.4"
                  opacity="0.72"
                />
                <path
                  d="M424 125 C432 108 450 106 456 116 C444 124 432 126 424 125 Z M476 116 C486 100 504 100 508 111 C496 118 484 118 476 116 Z M452 126 C462 140 479 142 486 132 C474 125 460 124 452 126 Z"
                  fill="none"
                  stroke="#e0a64b"
                  strokeWidth="1.3"
                  opacity="0.7"
                />
              </svg>

              {/* Card Header Row: Editorial Serif Loyalty Card | Collect • Enjoy • Repeat */}
              <header className="pc-card-head">
                <div className="pc-card-brand">
                  <span className="pc-card-edition">NO. 01 · COLLECTOR EDITION</span>
                  <b>Loyalty Card</b>
                </div>
                <div className="pc-card-tagline">
                  <span>Collect</span>
                  <i aria-hidden="true">&bull;</i>
                  <span>Enjoy</span>
                  <i aria-hidden="true">&bull;</i>
                  <span>Repeat</span>
                  <span className="pc-count-pill" aria-label={`${count} of ${TOTAL} stamps`}>
                    {count}/{TOTAL}
                  </span>
                </div>
              </header>

              {/* Card Middle Body: 4×2 Coffee Slots + Wavy Deep-Teal Gift Seal */}
              <div className="pc-card-body">
                <ol className="pc-grid" aria-label="Loyalty punch slots">
                  {Array.from({ length: TOTAL }, (_, i) => {
                    const isStamped = punched[i];
                    const isTarget = activeSlot === i;
                    const showTool = isTarget && (phase === "pressing" || phase === "impact" || phase === "lifting");
                    const showBurst = justPunchedSlot === i && isStamped;

                    return (
                      <li key={i} className={`pc-slot-wrap ${isStamped ? "is-punched" : ""}`}>
                        <button
                          type="button"
                          className={`pc-slot ${isStamped ? "is-punched" : ""} ${
                            isTarget && phase === "pressing" ? "is-aimed" : ""
                          }`}
                          disabled={busy || (isStamped && !full)}
                          onClick={() => triggerPunchAt(i)}
                          aria-label={
                            isStamped
                              ? `Stamp ${i + 1} punched`
                              : `Punch stamp ${i + 1} of ${TOTAL}`
                          }
                        >
                          <SteamingCupIcon className="pc-cup-icon" />

                          {/* Punched state: embossed check spark in corner */}
                          {isStamped && (
                            <span className="pc-punched-badge" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </button>

                        {/* 3D falling paper chad cutout with coffee cup */}
                        {isStamped && (
                          <span className="pc-chad" aria-hidden="true">
                            <SteamingCupIcon className="pc-chad-cup" />
                          </span>
                        )}

                        {/* Concentric impact shockwave + 8 radial sparks */}
                        {showBurst && (
                          <span className="pc-impact-fx" aria-hidden="true">
                            <i className="pc-shockwave" />
                            {Array.from({ length: 8 }, (_, s) => (
                              <i
                                key={s}
                                className="pc-spark"
                                style={{ "--sa": `${s * 45}deg` } as CSSProperties}
                              />
                            ))}
                          </span>
                        )}

                        {/* 3D Mechanical Brass & Deep-Teal Puncher Tool */}
                        {showTool && (
                          <span
                            className={`pc-tool ${phase === "impact" ? "is-impact" : ""} ${
                              phase === "lifting" ? "is-leaving" : ""
                            }`}
                            aria-hidden="true"
                          >
                            <span className="pc-tool-shadow" />
                            <span className="pc-tool-head" />
                            <span className="pc-tool-handle" />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>

                {/* Right-side wavy deep-teal Reward Seal */}
                <div className="pc-seal-col">
                  <RewardSeal progress={count / TOTAL} unlocked={full} />
                </div>
              </div>

              {/* Bottom-left stylized Zentro "Z" emblem */}
              <div className="pc-card-foot" aria-hidden="true">
                <svg className="pc-z-mark" viewBox="0 0 478 400" fill="none">
                  <g transform="translate(-220.243495,653.586048) scale(0.100000,-0.100000)" fill="currentColor">
                    <path d={ZENTRO_Z_PATH} />
                  </g>
                </svg>
              </div>

              {/* 8/8 Celebration Stamp Banner + Confetti/Bean Burst */}
              {full && (
                <>
                  <div className="pc-unlock-ribbon" role="status">
                    <Sparkles size={16} aria-hidden="true" />
                    <span>Free Reward Unlocked!</span>
                  </div>
                  <div className="pc-finale-burst" aria-hidden="true">
                    {Array.from({ length: 28 }, (_, i) => (
                      <em
                        key={i}
                        className={`pc-confetti ${i % 4 === 0 ? "is-bean" : ""}`}
                        style={
                          {
                            "--a": `${(i * 360) / 28}deg`,
                            "--d": `${160 + (i % 5) * 34}px`,
                            "--delay": `${(i % 6) * 28}ms`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Realistic soft ground shadow beneath the floating card */}
            <div className="pc-ground-shadow" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
