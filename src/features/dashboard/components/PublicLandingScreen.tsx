import { useEffect, useRef, useState } from "react";
import { LandingHeader, LandingSectionIndex, LandingFooter } from "./LandingNavigation";
import { LandingHero } from "./LandingHero";
import { VenueExamples, LandingOffers } from "./LandingExamples";
import { LandingMerchantTools } from "./LandingMerchantTools";
import { LandingGuestJourney } from "./LandingGuestJourney";
import { LaunchGuide, MerchantQuestions, LandingSignup } from "./LandingLaunch";
import landingStyles from "./public-landing.css?raw";

export function PublicLandingScreen() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty("--drift", `${Math.min(20, Math.max(0, y * 0.035))}px`);
      el.style.setProperty("--page", String(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0));
      setScrolled(y > 12);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={rootRef} className="zt-site flex min-h-dvh flex-col">
      <style>{landingStyles}</style>

      <div
        aria-hidden
        className="zt-progress fixed inset-x-0 top-0 z-50 h-0.5 origin-left"
        style={{ transform: "scaleX(var(--page, 0))" }}
      />

      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-[#a03b15] focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to main content
      </a>

      <LandingHeader scrolled={scrolled} />
      <main id="landing-main" tabIndex={-1} className="flex-1">
        <LandingHero />
        <LandingSectionIndex />
        <VenueExamples />
        <LandingMerchantTools />
        <LandingGuestJourney />
        <LandingOffers />
        <LaunchGuide />
        <MerchantQuestions />
        <LandingSignup />
      </main>
      <LandingFooter />
    </div>
  );
}
