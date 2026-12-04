import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CafeIllustration } from "@/components/auth/CafeIllustration";
import { ZentroLogo } from "@/components/brand/ZentroLogo";
import { Button } from "@/components/ui/button";

const bounds = "mx-auto w-full max-w-[1260px] px-5 sm:px-8 lg:px-12";
const navLink =
  "inline-flex min-h-[44px] items-center justify-center rounded-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";
const action = "min-h-[46px] rounded-lg px-4 shadow-none";
const eyebrow = "text-[11px] font-bold tracking-[0.18em] uppercase text-muted-foreground";

const capabilities = [
  {
    title: "Discover cafés and offers",
    detail:
      "Find a place to try, see what’s on the menu, and browse offers from participating cafés.",
  },
  {
    title: "Order at the table",
    detail:
      "At cafés with Zentro table ordering, scan a QR code to open the menu and send your order.",
  },
  {
    title: "Run service and loyalty",
    detail: "Manage orders, kitchen tickets, offers and rewards from your merchant workspace.",
  },
];

function LandingHeader() {
  return (
    <header className="border-b border-border">
      <div className={`${bounds} grid items-center gap-x-4 pt-2.5 md:grid-cols-[auto_1fr] md:py-4`}>
        <Link
          to="/"
          aria-label="Zentro home"
          className={`${navLink} justify-self-start text-primary`}
        >
          <ZentroLogo className="h-8 w-auto" title="" />
        </Link>
        <nav
          aria-label="Main navigation"
          className="grid grid-cols-4 items-stretch border-t border-border text-center text-sm md:grid-cols-[1fr_auto] md:border-0"
        >
          <div className="contents md:flex md:justify-center md:gap-7">
            <Link to="/stores" className={navLink}>
              Explore cafés
            </Link>
            <Link to="/offers" className={navLink}>
              Offers
            </Link>
            <Link to="/auth/merchant" className={navLink}>
              For merchants
            </Link>
          </div>
          <Link to="/auth/login" search={{ redirect: undefined }} className={navLink}>
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}

function LandingHero() {
  return (
    <section
      className={`${bounds} grid items-center gap-9 pt-10 pb-10 sm:gap-11 sm:py-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14 lg:py-18`}
      aria-labelledby="landing-title"
    >
      <div>
        <p className={`${eyebrow} flex items-center gap-2.5`}>
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[var(--brass,var(--gold))]"
          />
          Ordering &amp; loyalty for cafés
        </p>
        <h1
          id="landing-title"
          className="mt-4 font-editorial text-[clamp(3.25rem,7.25vw,6rem)] leading-[.9] font-normal tracking-[-.04em] text-primary"
        >
          Find your next
          <br className="hidden min-[360px]:block" /> <em>favorite café.</em>
        </h1>
        <p className="mt-5 max-w-[43ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
          Discover cafés and their offers. If you run one, bring ordering, point of sale, and
          loyalty together with Zentro.
        </p>

        <div className="mt-7 grid gap-x-6 border-t border-border sm:grid-cols-2">
          <section aria-labelledby="landing-customer" className="py-4 sm:pt-5 sm:pb-0">
            <h2 id="landing-customer" className={eyebrow}>
              For customers
            </h2>
            <Button asChild className={`${action} mt-2.5`}>
              <Link to="/stores">
                Explore cafés <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
              <Link to="/offers" className={navLink}>
                Browse offers
              </Link>
              <Link to="/auth/login" search={{ redirect: undefined }} className={navLink}>
                Sign in
              </Link>
            </div>
          </section>
          <section
            aria-labelledby="landing-merchant"
            className="border-t border-border pt-4 sm:border-t-0 sm:border-l sm:pt-5 sm:pl-6"
          >
            <h2 id="landing-merchant" className={eyebrow}>
              For merchants
            </h2>
            <Button asChild variant="outline" className={`${action} mt-2.5 bg-surface`}>
              <Link to="/auth/merchant/signup" search={{ redirect: undefined }}>
                Start your store <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <div className="mt-1 text-sm">
              <Link to="/auth/merchant/login" search={{ redirect: undefined }} className={navLink}>
                Merchant sign in
              </Link>
            </div>
          </section>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="overflow-hidden rounded-t-[5.5rem] rounded-b-2xl bg-[var(--brand-primary)] px-4 pt-5 pb-3 text-ticket sm:mx-auto sm:w-full sm:max-w-[560px] sm:rounded-t-[8rem] sm:px-6 sm:pt-9 sm:pb-5 lg:max-w-none"
      >
        <CafeIllustration className="block w-full" />
        <div className="mx-3 flex items-center justify-between gap-3 border-t border-current/25 py-3 sm:mx-5">
          <span className="font-editorial text-xl italic sm:text-2xl">The neighborhood café</span>
          <ZentroLogo className="h-5 w-auto" title="" />
        </div>
      </div>
    </section>
  );
}

function LandingCapabilities() {
  return (
    <section
      id="features"
      aria-labelledby="landing-features"
      className="border-y border-border bg-mist/50"
    >
      <div
        className={`${bounds} grid gap-6 py-8 sm:py-10 lg:grid-cols-[.72fr_2fr] lg:items-start lg:gap-12`}
      >
        <h2
          id="landing-features"
          className="max-w-[15ch] font-editorial text-4xl leading-[.95] font-normal text-primary sm:text-5xl"
        >
          From table to counter.
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          {capabilities.map(({ title, detail }) => (
            <li key={title} className="border-t border-border pt-3 sm:pt-4">
              <h3 className="text-sm font-bold text-foreground">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PublicLandingScreen() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <LandingHeader />
      <main id="landing-main" tabIndex={-1} className="flex-1">
        <LandingHero />
        <LandingCapabilities />
      </main>
      <footer
        className={`${bounds} flex flex-wrap items-center justify-between gap-x-6 pt-3 pb-4 text-sm text-muted-foreground`}
      >
        <p>© {new Date().getFullYear()} Zentro Globe</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
          <a href="#features" className={navLink}>
            Features
          </a>
          <Link to="/auth/signup" search={{ redirect: undefined }} className={navLink}>
            Create customer account
          </Link>
          <Link to="/offline" className={navLink}>
            Offline status
          </Link>
        </nav>
      </footer>
    </div>
  );
}
