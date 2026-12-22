import { Link } from "@tanstack/react-router";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";

export function LandingHeader({ scrolled }: { scrolled: boolean }) {
  return (
    <header className="zt-header" data-scrolled={scrolled}>
      <div className="zt-wrap zt-nav">
        <Link to="/" aria-label="Zentro home">
          <ZentroLogo className="h-7 w-auto" title="Zentro" />
        </Link>
        <nav className="zt-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <Link to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}>Explore cafés</Link>
          <Link to="/offers">Deals &amp; offers</Link>
          <Link to="/auth/merchant">For merchants</Link>
        </nav>
        <div className="zt-actions">
          <Link className="zt-login" to="/auth/login" search={{ redirect: undefined }}>
            Sign in
          </Link>
          <Link
            className="zt-button zt-primary zt-nav-button"
            to="/auth/merchant/signup"
            search={{ redirect: undefined }}
          >
            Launch your store
          </Link>
        </div>
      </div>
    </header>
  );
}

export function LandingSectionIndex() {
  return (
    <div className="zt-index">
      <div className="zt-wrap">
        <span>Inside Zentro</span>
        <a href="#zt-venues">
          01 <b>Venues</b>
        </a>
        <a href="#features">
          02 <b>Tools</b>
        </a>
        <a href="#zt-journey-title">
          03 <b>Guest experience</b>
        </a>
        <a href="#zt-offers">
          04 <b>Rewards</b>
        </a>
        <a href="#zt-launch">
          05 <b>Setup</b>
        </a>
        <a href="#zt-faq">
          06 <b>FAQ</b>
        </a>
      </div>
    </div>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-[#d6e7dd]/40 bg-background px-4 py-10 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 md:flex-row">
        <div className="flex items-center gap-2">
          <ZentroLogo className="h-6 w-auto text-[#16382b]" title="Zentro" />
          <span className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Zentro Globe. All rights reserved.
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
          <Link to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }} className="transition-colors hover:text-[#16382b]">
            Discover Cafés
          </Link>
          <Link to="/offers" className="transition-colors hover:text-[#16382b]">
            Special Offers
          </Link>
          <Link
            to="/auth/signup"
            search={{ redirect: undefined }}
            className="transition-colors hover:text-[#16382b]"
          >
            Customer Sign Up
          </Link>
          <Link
            to="/auth/merchant/signup"
            search={{ redirect: undefined }}
            className="transition-colors hover:text-[#16382b]"
          >
            Merchant Partner
          </Link>
          <Link to="/offline" className="transition-colors hover:text-[#16382b]">
            Offline Status
          </Link>
        </div>
      </div>
    </footer>
  );
}
