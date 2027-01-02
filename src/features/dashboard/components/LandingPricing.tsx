import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  ChefHat,
  Clock,
  CreditCard,
  Gift,
  Globe2,
  Infinity as InfinityIcon,
  Info,
  Lock,
  Minus,
  Package,
  Percent,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  WifiOff,
} from "lucide-react";
import { subscriptionsApi } from "@/features/subscriptions/api/subscriptions";
import type {
  BillingCycle,
  MarketPricingInfo,
  PlanPriceEntry,
} from "@/features/subscriptions/types";
import { Reveal } from "./LandingReveal";
import "./landing-pricing.css";

const CYCLE_ORDER: BillingCycle[] = ["monthly", "quarterly", "yearly"];

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

const ORDER_TILES = [
  { icon: QrCode, label: "QR & App Orders" },
  { icon: BookOpen, label: "Digital & PDF Menus" },
  { icon: ChefHat, label: "Kitchen & Bar Prep" },
  { icon: Package, label: "Inventory Control" },
  { icon: Gift, label: "Loyalty & Offers" },
  { icon: BarChart3, label: "Analytics & Reports" },
] as const;

const POS_TILES = [
  { icon: Printer, label: "Bills & Receipt Print" },
  { icon: Receipt, label: "POS & Unpaid Bills" },
  { icon: Percent, label: "Discounts & Split Pay" },
  { icon: Wallet, label: "Cash In/Out & Shifts" },
  { icon: BarChart3, label: "POS Accounts & Z-Reports" },
  { icon: WifiOff, label: "Schedules & Offline Sync" },
] as const;

function formatMoney(amount: number | string, symbol: string): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${symbol} ${amount}`;
  const hasDecimals = Math.abs(num - Math.round(num)) > 0.001;
  const formatted = num.toLocaleString("en-US", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  const needsSpace = symbol.length > 2 && !symbol.endsWith("$");
  return needsSpace ? `${symbol} ${formatted}` : `${symbol}${formatted}`;
}

function cycleSuffix(cycle: BillingCycle): string {
  if (cycle === "monthly") return "/ mo";
  if (cycle === "quarterly") return "/ 3 mo";
  return "/ yr";
}

function marketShortCode(code: string): string {
  if (code === "NP") return "NPR";
  if (code === "IN") return "INR";
  return "USD";
}

function marketLabel(mkt: MarketPricingInfo): string {
  if (mkt.market_code === "INTL") return "Global";
  return mkt.market_name;
}

export function LandingPricing() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["public-subscription-catalog"],
    queryFn: () => subscriptionsApi.getCatalog(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const markets = data?.markets ?? [];
  const plans = data?.plans ?? [];

  const [selectedMarketCode, setSelectedMarketCode] = useState<string>("NP");
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>("yearly");
  const [outletsCount, setOutletsCount] = useState<number>(1);

  const activeMarket: MarketPricingInfo | undefined = useMemo(() => {
    if (!markets.length) return undefined;
    return markets.find((m) => m.market_code === selectedMarketCode) ?? markets[0];
  }, [markets, selectedMarketCode]);

  const availableCycles: BillingCycle[] = useMemo(() => {
    if (!activeMarket) return ["monthly", "yearly"];
    const present = new Set(activeMarket.prices.map((p) => p.billing_cycle));
    return CYCLE_ORDER.filter((c) => present.has(c));
  }, [activeMarket]);

  useEffect(() => {
    if (!availableCycles.length) return;
    if (!availableCycles.includes(selectedCycle)) {
      setSelectedCycle(availableCycles.includes("yearly") ? "yearly" : availableCycles[0]);
    }
  }, [availableCycles, selectedCycle]);

  const getPriceForPlan = (planCode: string): PlanPriceEntry | undefined => {
    if (!activeMarket) return undefined;
    return activeMarket.prices.find(
      (p) => p.plan_code === planCode && p.billing_cycle === selectedCycle,
    );
  };

  const setupFeeNum = activeMarket ? Number(activeMarket.setup_fee_amount) : 0;
  const setupFeeWaived = Boolean(
    activeMarket?.setup_fee_waived_on_yearly && selectedCycle === "yearly",
  );
  const branchDiscountPct = activeMarket ? Number(activeMarket.branch_discount_percent) : 40;
  const extraBranchFactor = Math.max(0, (100 - branchDiscountPct) / 100);
  const secondBranchPercent = Math.round(extraBranchFactor * 100);

  return (
    <section
      id="pricing"
      className="zprice"
      data-market={activeMarket?.market_code ?? "NP"}
      aria-labelledby="zt-pricing-title"
    >
      <div className="zprice-inner">
        {/* Bold Editorial Heading */}
        <Reveal>
          <div className="zprice-head">
            <span className="zprice-eyebrow">05 / Subscription Plans</span>
            <h2 id="zt-pricing-title">
              Pick your{" "}
              <em>
                pace.
                <svg viewBox="0 0 180 18" fill="none" aria-hidden="true">
                  <path
                    d="M3 13.5C44 5 126 3.5 177 11.5"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </em>{" "}
              Grow at will.
            </h2>

            <div className="zprice-flow" aria-label="Plan highlights">
              <span>{activeMarket?.trial_days ?? 14}-day free trial</span>
              <i aria-hidden="true">→</i>
              <span>Unlimited tables &amp; items</span>
              <i aria-hidden="true">→</i>
              <span>Upgrade anytime</span>
            </div>
          </div>
        </Reveal>

        {/* Interactive Controls Dock: Market + Cycle + Branch Estimator + AI Preview */}
        {activeMarket && (
          <Reveal delay={60}>
            <div className="zprice-dock">
              {/* Country / Market Selector */}
              <div
                className="zprice-group"
                role="group"
                aria-label="Select country pricing"
              >
                {markets.map((mkt) => {
                  const isActive = mkt.market_code === activeMarket.market_code;
                  return (
                    <button
                      key={mkt.market_code}
                      type="button"
                      className="zprice-tab"
                      aria-pressed={isActive}
                      onClick={() => setSelectedMarketCode(mkt.market_code)}
                    >
                      <span className="zprice-code">{marketShortCode(mkt.market_code)}</span>
                      <span>{marketLabel(mkt)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Billing Cycle */}
              <div
                className="zprice-group"
                role="group"
                aria-label="Select billing cycle"
              >
                {availableCycles.map((cycle) => {
                  const active = selectedCycle === cycle;
                  return (
                    <button
                      key={cycle}
                      type="button"
                      className="zprice-tab zprice-tab-white"
                      aria-pressed={active}
                      onClick={() => setSelectedCycle(cycle)}
                    >
                      <span>{CYCLE_LABELS[cycle]}</span>
                      {cycle === "yearly" && (
                        <span className="zprice-save-tag">
                          {setupFeeNum > 0 ? "No setup fee" : "2 mo free"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Interactive Multi-Branch Estimator */}
              <div className="zprice-branch-pill" aria-label="Estimate multi-branch pricing">
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{outletsCount === 1 ? "1 outlet" : `${outletsCount} outlets`}</span>
                <div className="zprice-stepper">
                  <button
                    type="button"
                    aria-label="Decrease outlet count"
                    disabled={outletsCount <= 1}
                    onClick={() => setOutletsCount((c) => Math.max(1, c - 1))}
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span aria-live="polite">{outletsCount}</span>
                  <button
                    type="button"
                    aria-label="Increase outlet count"
                    disabled={outletsCount >= 10}
                    onClick={() => setOutletsCount((c) => Math.min(10, c + 1))}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* AI Assistant Add-on — Coming Soon */}
              <div className="zprice-ai-soon" aria-label="AI Assistant add-on coming soon">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>AI Assistant</span>
                <span className="zprice-soon-tag">Coming Soon</span>
              </div>
            </div>

            {/* Live Nepal First-50 Launch Offer Ribbon */}
            {activeMarket.launch_offer_enabled &&
              activeMarket.launch_slots_remaining > 0 &&
              selectedCycle === "yearly" && (
                <div className="zprice-launch-ribbon">
                  <span className="zprice-launch-slot">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {activeMarket.launch_slots_remaining} / {activeMarket.launch_offer_quota} SLOTS LEFT
                  </span>
                  <span>
                    First {activeMarket.launch_offer_quota} Nepal outlets lock Year 1 launch pricing
                    (renews at standard rate in Year 2).
                  </span>
                </div>
              )}
          </Reveal>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="zprice-grid">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-[520px] animate-pulse rounded-[34px] border border-white/15 bg-white/10"
              />
            ))}
          </div>
        )}

        {/* Error State (zero hardcoded fallback prices) */}
        {isError && !isLoading && (
          <div className="mx-auto mt-10 max-w-md rounded-[28px] border border-white/20 bg-white/10 p-8 text-center backdrop-blur-sm">
            <Globe2 className="mx-auto h-8 w-8 text-[#d2e823]" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-extrabold text-white">
              Loading live pricing catalog
            </h3>
            <p className="mt-1 text-xs text-white/80">
              Pricing is loaded directly from Zentro's server so every country rate stays accurate.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#d2e823] px-5 py-2.5 text-sm font-extrabold text-[#16330e]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload plans
            </button>
          </div>
        )}

        {/* Two Bold Plan Cards */}
        {!isLoading && !isError && activeMarket && plans.length > 0 && (
          <div className="zprice-grid">
            {plans.map((plan, index) => {
              const price = getPriceForPlan(plan.code);
              const isPos = plan.includes_pos;
              const singleBase = price ? Number(price.amount) : 0;
              const hasLaunch = Boolean(
                activeMarket.launch_offer_enabled &&
                  activeMarket.launch_slots_remaining > 0 &&
                  selectedCycle === "yearly" &&
                  price?.launch_year_one_amount,
              );
              const singleLaunch =
                hasLaunch && price?.launch_year_one_amount
                  ? Number(price.launch_year_one_amount)
                  : null;

              // Multi-branch calculation: 1st outlet full rate + extra outlets at (100 - branchDiscount)%
              const branchMultiplier = 1 + (outletsCount - 1) * extraBranchFactor;
              const activePlanUnit = singleLaunch ?? singleBase;
              const totalDisplay = Math.round(activePlanUnit * branchMultiplier * 100) / 100;
              const standardTotalDisplay = Math.round(singleBase * branchMultiplier * 100) / 100;

              const taxNote = activeMarket.tax_handled_externally
                ? `${activeMarket.tax_label} via MoR`
                : `+ ${Number(activeMarket.tax_rate_percent)}% ${activeMarket.tax_label}`;
              const posBlockedByIrd = isPos && !activeMarket.pos_self_serve_allowed;

              return (
                <Reveal key={plan.code} delay={index * 90}>
                  <article
                    className={`zprice-card ${isPos ? "zprice-card-pos" : "zprice-card-order"}`}
                  >
                    {/* Top Badges */}
                    <div className="zprice-card-top">
                      <span className="zprice-kicker">
                        {isPos ? "Complete OS · With POS" : "Orders & Loyalty · No POS"}
                      </span>
                      <span className="zprice-stat-pill">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {plan.max_staff_logins} staff
                      </span>
                    </div>

                    <h3>{plan.name}</h3>
                    <p className="zprice-tagline">
                      {isPos
                        ? "Counter POS billing, receipt printing, shifts & offline sync."
                        : "QR & app ordering, kitchen prep, inventory, loyalty & reports."}
                    </p>

                    {/* Infographic Spec Pills */}
                    <div className="zprice-stats">
                      <span className="zprice-stat-pill">
                        <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        Tables &amp; items
                      </span>
                      <span className="zprice-stat-pill">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeMarket.trial_days}d trial
                      </span>
                      {isPos && (
                        <span className="zprice-stat-pill">
                          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Offline ready
                        </span>
                      )}
                    </div>

                    {/* Elevated Receipt-Style Price Ticket */}
                    <div className="zprice-ticket">
                      <div className="zprice-amount-row">
                        <span className="zprice-amount">
                          {price ? formatMoney(totalDisplay, activeMarket.currency_symbol) : "—"}
                        </span>
                        <span className="zprice-cycle">
                          {cycleSuffix(selectedCycle)}
                          {outletsCount > 1 ? ` · ${outletsCount} outlets` : ""}
                        </span>
                        {hasLaunch && singleLaunch !== null && (
                          <span className="zprice-strike">
                            {formatMoney(standardTotalDisplay, activeMarket.currency_symbol)}
                          </span>
                        )}
                      </div>

                      <div className="zprice-meta-row">
                        <span>{taxNote}</span>
                        {hasLaunch && (
                          <span className="zprice-meta-badge">
                            Yr 1 Launch · Yr 2{" "}
                            {formatMoney(standardTotalDisplay, activeMarket.currency_symbol)}
                          </span>
                        )}
                        {outletsCount > 1 && (
                          <span className="zprice-meta-badge">
                            {Math.round(branchDiscountPct)}% off extra branches
                          </span>
                        )}
                        {setupFeeNum > 0 && (
                          <span>
                            {setupFeeWaived
                              ? `✓ ${formatMoney(setupFeeNum, activeMarket.currency_symbol)} setup waived`
                              : `+ ${formatMoney(setupFeeNum, activeMarket.currency_symbol)} setup (waived yearly)`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Compact Nepal IRD Compliance Pill */}
                    {posBlockedByIrd && (
                      <div className="zprice-ird-pill">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                        <span>
                          <strong>Nepal IRD gate:</strong> POS billing is awaiting IRD enlistment.
                          Start on Zentro Order now or request pilot access.
                        </span>
                      </div>
                    )}

                    {/* Visual 2-Column Icon-Tile Feature Grid */}
                    <div className="zprice-features">
                      <p className="zprice-feat-label">
                        {isPos ? "Everything in Zentro Order, plus:" : "Included out of the box"}
                      </p>

                      {isPos ? (
                        <>
                          <ul className="zprice-feat-grid">
                            {POS_TILES.map(({ icon: Icon, label }) => (
                              <li key={label} className="zprice-feat-tile is-highlight">
                                <span className="zprice-feat-icon" aria-hidden="true">
                                  <Icon className="h-3.5 w-3.5" />
                                </span>
                                <span>{label}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="zprice-pos-note zprice-pos-note-included">
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Includes everything in Zentro Order + 15 staff logins.</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <ul className="zprice-feat-grid">
                            {ORDER_TILES.map(({ icon: Icon, label }) => (
                              <li key={label} className="zprice-feat-tile">
                                <span className="zprice-feat-icon" aria-hidden="true">
                                  <Icon className="h-3.5 w-3.5" />
                                </span>
                                <span>{label}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="zprice-pos-note">
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Counter POS, receipts &amp; cash shifts unlock on Zentro POS.</span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Action Buttons — route to /contact while online payments are being onboarded */}
                    <div className="zprice-cta-row">
                      <Link to="/contact" className="zprice-cta-main">
                        {posBlockedByIrd
                          ? "Contact for Trial & Pilot"
                          : `Start ${activeMarket.trial_days}-day free trial`}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}

        {/* Compact Infographic Trust Band */}
        {activeMarket && (
          <Reveal delay={140}>
            <div className="zprice-trust">
              <div className="zprice-trust-item">
                <span className="zprice-trust-icon" aria-hidden="true">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <strong>2nd+ branch at {secondBranchPercent}%</strong>
                  <span>Auto {Math.round(branchDiscountPct)}% brand discount</span>
                </div>
              </div>

              <div className="zprice-trust-item">
                <span className="zprice-trust-icon" aria-hidden="true">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <strong>{activeMarket.grace_period_days}-day grace period</strong>
                  <span>History &amp; loyalty never deleted</span>
                </div>
              </div>

              <div className="zprice-trust-item">
                <span className="zprice-trust-icon" aria-hidden="true">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <strong>AI Assistant add-on</strong>
                  <span>Coming soon for all plans</span>
                </div>
              </div>

              <div className="zprice-trust-item">
                <span className="zprice-trust-icon" aria-hidden="true">
                  {activeMarket.market_code === "NP" ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <strong>
                    {activeMarket.market_code === "NP"
                      ? "Fonepay · eSewa · Bank"
                      : "Paddle · Dodo · Bank"}
                  </strong>
                  <span>
                    {activeMarket.market_code === "NP"
                      ? "Fast local verification"
                      : "Global cards & local tax"}
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
