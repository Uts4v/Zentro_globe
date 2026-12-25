import { useEffect, useRef, useState } from "react";
import { QrCode, Gift, Sparkles, Coffee, Flame } from "lucide-react";
import {
  HomeCardScreen,
  MenuScreen,
  Phone,
  ScanScreen,
  TrackScreen,
  VoucherScreen,
} from "./LandingGuestScreens";

const STORY = [
  {
    icon: QrCode,
    title: "Scan at the table",
    body: "Customers point their camera at the code on the table. Your live menu opens in the browser. No app, no sign-in.",
  },
  {
    icon: Coffee,
    title: "Order from your live menu",
    body: "Photos, sizes and toppings, sent straight to the right station. Prices are always confirmed by the server.",
  },
  {
    icon: Flame,
    title: "Track it in the kitchen",
    body: "Guests see their order go from Received to Cooking to Ready, live from your kitchen screen.",
  },
  {
    icon: Sparkles,
    title: "Points, streaks and missions",
    body: "One tap to join. Every visit earns points and keeps guests coming back for the next reward.",
  },
  {
    icon: Gift,
    title: "Redeem offers at the counter",
    body: "Vouchers carry a QR and a one-time code. Staff scan it, and it can only be used once.",
  },
] as const;

const STORY_SCREENS = [ScanScreen, MenuScreen, TrackScreen, HomeCardScreen, VoucherScreen];

export function LandingGuestJourney() {
  const chapters = useRef<HTMLOListElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const list = chapters.current;
    if (!list) return;
    const desktop = window.matchMedia("(min-width: 800px) and (min-height: 620px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!desktop.matches) return;
      const center = window.innerHeight * 0.54;
      let closest = 0;
      let distance = Infinity;
      Array.from(list.children).forEach((chapter, i) => {
        const bounds = chapter.getBoundingClientRect();
        const delta = Math.abs(bounds.top + bounds.height / 2 - center);
        if (delta < distance) {
          closest = i;
          distance = delta;
        }
      });
      setStep(closest);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section className="zt-journey" aria-labelledby="zt-journey-title">
      <div className="zt-wrap">
        <p className="zt-label">03 / Guest experience</p>
        <h2 id="zt-journey-title" className="zt-heading">
          From the first scan
          <br />
          to the next visit.
        </h2>
        <div className="zt-chapters">
          <ol ref={chapters} className="zt-chapter-list">
            {STORY.map(({ title, body, icon: Icon }, i) => {
              const Screen = STORY_SCREENS[i];
              return (
                <li key={title} data-current={step === i}>
                  <span className="zt-chapter-no">0{i + 1} / 05</span>
                  <Icon size={24} aria-hidden />
                  <h3>{title}</h3>
                  <p>{body}</p>
                  <div className="zt-small-screen" aria-hidden="true">
                    <Phone>
                      <Screen />
                    </Phone>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="zt-story-device" aria-hidden="true">
            <div className="zt-device-halo" />
            <Phone>
              {STORY_SCREENS.map((Screen, i) => (
                <div className="zt-screen-layer" key={i} data-current={i === step}>
                  <Screen />
                </div>
              ))}
            </Phone>
            <span className="zt-caption">
              GUEST VIEW <b>0{step + 1} / 05</b>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
