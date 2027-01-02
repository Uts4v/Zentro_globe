import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { ZentroLogo } from "@/shared/components/brand/ZentroLogo";

export function LandingHeader({ scrolled }: { scrolled: boolean }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="zt-header" data-scrolled={scrolled}>
      <div className="zt-wrap zt-nav">
        <Link to="/" aria-label="Zentro home" onClick={() => setMobileMenuOpen(false)}>
          <ZentroLogo className="h-7 w-auto" title="Zentro" />
        </Link>
        <nav className="zt-nav-links" aria-label="Main navigation">
          <Link to="/" hash="features">
            Features
          </Link>
          <Link to="/" hash="pricing">
            Pricing
          </Link>
          <Link
            to="/stores"
            search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
          >
            Explore cafés
          </Link>
          <Link to="/offers">Deals &amp; offers</Link>
          <Link to="/auth/merchant">For merchants</Link>
          <Link to="/contact" activeProps={{ className: "zt-nav-active" }}>
            Contact Us
          </Link>
        </nav>
        <div className="zt-actions">
          <Link className="zt-login" to="/auth/login" search={{ redirect: undefined }}>
            Sign in
          </Link>
          <Link className="zt-button zt-primary zt-nav-button" to="/contact">
            Start free trial
          </Link>
          <button
            type="button"
            className="zt-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="zt-mobile-menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div id="zt-mobile-menu" className="zt-mobile-drawer">
          <nav className="zt-wrap zt-mobile-nav" aria-label="Mobile navigation">
            <Link to="/" hash="features" onClick={() => setMobileMenuOpen(false)}>
              Features
            </Link>
            <Link to="/" hash="pricing" onClick={() => setMobileMenuOpen(false)}>
              Pricing
            </Link>
            <Link
              to="/stores"
              search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
              onClick={() => setMobileMenuOpen(false)}
            >
              Explore cafés
            </Link>
            <Link to="/offers" onClick={() => setMobileMenuOpen(false)}>
              Deals &amp; offers
            </Link>
            <Link to="/auth/merchant" onClick={() => setMobileMenuOpen(false)}>
              For merchants
            </Link>
            <Link
              to="/contact"
              activeProps={{ className: "zt-nav-active" }}
              onClick={() => setMobileMenuOpen(false)}
            >
              Contact Us
            </Link>
            <Link
              to="/auth/login"
              search={{ redirect: undefined }}
              onClick={() => setMobileMenuOpen(false)}
            >
              Sign in
            </Link>
          </nav>
        </div>
      )}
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
        <a href="#pricing">
          05 <b>Pricing</b>
        </a>
        <a href="#zt-launch">
          06 <b>Setup</b>
        </a>
        <a href="#zt-faq">
          07 <b>FAQ</b>
        </a>
      </div>
    </div>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-[#d6e7dd] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-4">
            <Link to="/" aria-label="Zentro home" className="inline-flex items-center">
              <ZentroLogo className="h-6 w-auto text-[#16382b]" title="Zentro" />
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#5f6f66]">
              Smart POS, QR table ordering, kitchen workflows, and customer loyalty built for modern
              cafés and restaurants.
            </p>
          </div>

          {/* Platform */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#14261d]">
              Platform
            </h3>
            <ul className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-[#5f6f66]">
              <li>
                <Link
                  to="/stores"
                  search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
                  className="transition-colors hover:text-[#166534]"
                >
                  Discover Cafés
                </Link>
              </li>
              <li>
                <Link to="/offers" className="transition-colors hover:text-[#166534]">
                  Special Offers
                </Link>
              </li>
              <li>
                <Link to="/" hash="pricing" className="transition-colors hover:text-[#166534]">
                  Pricing &amp; Plans
                </Link>
              </li>
              <li>
                <Link
                  to="/auth/signup"
                  search={{ redirect: undefined }}
                  className="transition-colors hover:text-[#166534]"
                >
                  Customer Sign Up
                </Link>
              </li>
              <li>
                <Link
                  to="/auth/merchant/signup"
                  search={{ redirect: undefined }}
                  className="transition-colors hover:text-[#166534]"
                >
                  Merchant Partner
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-[#166534]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/offline" className="transition-colors hover:text-[#166534]">
                  Offline Status
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#14261d]">
              Contact
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-xs text-[#5f6f66]">
              <li>
                <a
                  href="mailto:support@zentroloyalty.app"
                  className="inline-flex items-center gap-2 transition-colors hover:text-[#166534]"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#1f8a5b]" aria-hidden="true" />
                  <span>support@zentroloyalty.app</span>
                </a>
              </li>
              <li>
                <a
                  href="tel:+9779862279973"
                  className="inline-flex items-center gap-2 transition-colors hover:text-[#166534]"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#1f8a5b]" aria-hidden="true" />
                  <span>+977 9862279973</span>
                </a>
              </li>
              <li className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1f8a5b]" aria-hidden="true" />
                <span>Kathmandu, Nepal</span>
              </li>
            </ul>
            <div className="mt-4">
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] transition-colors hover:text-[#123728]"
              >
                Send us a message
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-9 flex flex-col items-center justify-between gap-3 border-t border-[#d6e7dd]/80 pt-6 text-xs text-[#5f6f66] sm:flex-row">
          <span>© {new Date().getFullYear()} Zentro Globe. All rights reserved.</span>
          <Link to="/contact" className="font-medium transition-colors hover:text-[#166534]">
            Need help? Contact Support
          </Link>
        </div>
      </div>
    </footer>
  );
}
