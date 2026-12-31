import { useEffect, useRef, useState } from "react";
import { LandingHeader, LandingFooter } from "./LandingNavigation";
import { LandingShowcase } from "./LandingShowcase";
import { VenueExamples, LandingOffers } from "./LandingExamples";
import { LandingMerchantTools } from "./LandingMerchantTools";
import { LandingStory } from "./LandingStory";
import { LaunchGuide, MerchantQuestions, LandingSignup } from "./LandingPlay";
import { LandingPunch } from "./LandingPunch";
import { ZentroWriting } from "./ZentroWriting";
import landingStyles from "./public-landing.css?raw";
import themeStyles from "./landing-theme.css?raw";

export function PublicLandingScreen() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const phone = window.matchMedia("(max-width: 800px), (pointer: coarse)");
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      // Updating these restyles the whole page, so phones skip it.
      if (!phone.matches) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        el.style.setProperty("--drift", `${Math.min(60, Math.max(0, y * 0.12))}px`);
        el.style.setProperty("--page", String(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0));
      }
      setScrolled(y > 12);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch" || still.matches) return;
      el.style.setProperty("--px", String(e.clientX / window.innerWidth - 0.5));
      el.style.setProperty("--py", String(e.clientY / window.innerHeight - 0.5));
    };
    update();
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={rootRef} className="zt-site flex min-h-dvh flex-col">
      <style>{themeStyles.split("\n")[0] + landingStyles + themeStyles}</style>

      <div
        aria-hidden
        className="zt-progress fixed inset-x-0 top-0 z-50 h-0.5 origin-left"
        style={{ transform: "scaleX(var(--page, 0))" }}
      />

      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-[#1f8a5b] focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to main content
      </a>

      <ZentroWriting />
      <LandingHeader scrolled={scrolled} />
      <main id="landing-main" tabIndex={-1} className="flex-1">
        <LandingShowcase />
        <LandingStory />
        <LandingPunch />
        <VenueExamples />
        <LandingMerchantTools />
        <LandingOffers />
        <LaunchGuide />
        <MerchantQuestions />
        <LandingSignup />
      </main>
      <LandingFooter />
    </div>
  );
}