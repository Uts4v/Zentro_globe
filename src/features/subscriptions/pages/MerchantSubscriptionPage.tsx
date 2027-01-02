import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/shared/lib/auth";
import { subscriptionsApi } from "../api/subscriptions";
import { computeCountdown, formatTimeLeft } from "../components/SubscriptionStatusBanner";
import type {
  BillingCycle,
  MarketPricingInfo,
  MySubscriptionResponse,
  PlanPriceEntry,
  SubscriptionPaymentRecord,
  SubscriptionQuote,
} from "../types";

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: "Monthly",
  quarterly: "3 Months",
  yearly: "Yearly",
};

const FEATURE_ROWS: {
  key: keyof MySubscriptionResponse["entitlements"]["features"];
  label: string;
  isPosOnly?: boolean;
}[] = [
  { key: "qr_app_storefront_orders", label: "QR, app & storefront orders (accept or reject)" },
  { key: "menu_pdf_specials", label: "Menu, PDF menu & Today's Special" },
  { key: "tables_preparation", label: "Tables, dining areas & Preparation (KDS)" },
  { key: "inventory", label: "Inventory & stock management" },
  { key: "analytics_reports_accounts", label: "Analytics, Reports & Accounts" },
  { key: "customers_loyalty_offers", label: "Customers, Loyalty, Offers & Redeem" },
  { key: "brand_team_settings", label: "Brand & branches, Team & Settings" },
  { key: "bill_generation_printing", label: "Bill generation & thermal receipt printing", isPosOnly: true },
  { key: "pos_order_screen_discounts", label: "POS order screen, unpaid bills & discounts", isPosOnly: true },
  { key: "cash_shifts_pos_reports", label: "Cash in/out, POS accounts & Z-reports", isPosOnly: true },
  { key: "staff_schedule_sync_offline", label: "Staff schedule, sync conflicts & offline billing", isPosOnly: true },
];

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  trialing: { label: "14-Day Free Trial", cls: "bg-primary/10 text-primary border-primary/25" },
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  past_due: { label: "7-Day Grace Period", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  suspended: { label: "Account Limited", cls: "bg-rose-50 text-rose-700 border-rose-300" },
  cancelled: { label: "Cancelled", cls: "bg-muted text-muted-foreground border-border" },
};

const PAYMENT_STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-slate-100 text-slate-700" },
  submitted: { label: "Under Verification", cls: "bg-amber-100 text-amber-800" },
  verified: { label: "Verified & Paid", cls: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Rejected", cls: "bg-rose-100 text-rose-700" },
  refunded: { label: "Refunded", cls: "bg-slate-100 text-slate-600" },
  expired: { label: "Expired", cls: "bg-slate-100 text-slate-500" },
};

function fmtMoney(symbol: string, amount: string | number): string {
  const n = Number(amount);
  if (Number.isNaN(n)) return `${symbol} ${amount}`;
  const formatted = Number.isInteger(n)
    ? n.toLocaleString()
    : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol} ${formatted}`;
}

export function MerchantSubscriptionPage() {
  const { refreshMerchantProfile } = useAuth();
  const [data, setData] = useState<MySubscriptionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Checkout state
  const [marketCode, setMarketCode] = useState<string>("NP");
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>("zentro_order");
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>("yearly");
  const [includeAiAddon, setIncludeAiAddon] = useState(false);
  const [applyLaunchOffer, setApplyLaunchOffer] = useState(true);
  const [launchTermsAck, setLaunchTermsAck] = useState(false);
  const [provider, setProvider] = useState<string>("fonepay");
  const [reference, setReference] = useState("");
  const [payerNote, setPayerNote] = useState("");

  // Live quote
  const [quote, setQuote] = useState<SubscriptionQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  // Proof submission modal/inline for existing pending invoice
  const [proofInvoice, setProofInvoice] = useState<SubscriptionPaymentRecord | null>(null);
  const [proofRef, setProofRef] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [proofBusy, setProofBusy] = useState(false);

  // Downgrade / Cancel
  const [downgradeBusy, setDowngradeBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await subscriptionsApi.getMe();
      setData(res);
      setMarketCode(res.market_code || "NP");
      setSelectedPlanCode(res.entitlements.plan_code || "zentro_order");
      const mkt = res.catalog.markets.find((m) => m.market_code === res.market_code);
      const preferredCycle: BillingCycle = mkt?.push_yearly_billing
        ? "yearly"
        : (res.entitlements.billing_cycle || "yearly");
      setSelectedCycle(preferredCycle);
      setIncludeAiAddon(res.entitlements.ai.enabled);
      if (mkt?.providers?.length) {
        setProvider(mkt.providers[0].code);
      }
    } catch (e: unknown) {
      setError((e as Error).message || "Could not load subscription details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeMarket: MarketPricingInfo | undefined = useMemo(
    () => data?.catalog.markets.find((m) => m.market_code === marketCode) ?? data?.catalog.markets[0],
    [data, marketCode],
  );

  const availableCycles: BillingCycle[] = useMemo(() => {
    if (!activeMarket) return ["yearly"];
    const order: BillingCycle[] = ["monthly", "quarterly", "yearly"];
    const present = new Set(activeMarket.prices.map((p) => p.billing_cycle));
    return order.filter((c) => present.has(c));
  }, [activeMarket]);

  // Keep cycle & provider valid whenever market changes
  useEffect(() => {
    if (!activeMarket) return;
    if (!availableCycles.includes(selectedCycle)) {
      setSelectedCycle(availableCycles.includes("yearly") ? "yearly" : availableCycles[0]);
    }
    if (
      activeMarket.providers.length > 0 &&
      !activeMarket.providers.some((p) => p.code === provider)
    ) {
      setProvider(activeMarket.providers[0].code);
    }
  }, [activeMarket, availableCycles, selectedCycle, provider]);

  // Fetch live quote from backend whenever selection changes
  useEffect(() => {
    if (!data || !activeMarket || !availableCycles.includes(selectedCycle)) return;
    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError("");
    subscriptionsApi
      .quote({
        plan_code: selectedPlanCode,
        billing_cycle: selectedCycle,
        market_code: activeMarket.market_code,
        include_ai_addon: includeAiAddon,
        apply_launch_offer: applyLaunchOffer,
      })
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setQuote(null);
          setQuoteError((e as Error).message || "Could not calculate quote.");
        }
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data, activeMarket, selectedPlanCode, selectedCycle, includeAiAddon, applyLaunchOffer, availableCycles]);

  function findPrice(planCode: string, cycle: BillingCycle): PlanPriceEntry | undefined {
    return activeMarket?.prices.find((p) => p.plan_code === planCode && p.billing_cycle === cycle);
  }

  const selectedProviderObj = activeMarket?.providers.find((p) => p.code === provider);
  const isManualProvider = selectedProviderObj?.mode === "manual_verification";

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!quote || quote.ird_blocked) return;
    if (quote.launch_offer_applied && !launchTermsAck) {
      toast.error("Please acknowledge the Year-2 standard renewal pricing before continuing.");
      return;
    }
    setSubmitting(true);
    setCheckoutBanner(null);
    try {
      const res = await subscriptionsApi.checkout({
        plan_code: selectedPlanCode,
        billing_cycle: selectedCycle,
        market_code: activeMarket?.market_code,
        provider,
        include_ai_addon: includeAiAddon,
        apply_launch_offer: applyLaunchOffer,
        launch_terms_acknowledged: launchTermsAck,
        external_reference: reference.trim(),
        payer_note: payerNote.trim(),
      });
      setReference("");
      setPayerNote("");
      if (res.gateway?.checkout_url) {
        window.open(res.gateway.checkout_url, "_blank", "noopener,noreferrer");
        toast.success(`Invoice ${res.payment.invoice_number} created — checkout opened.`);
      } else if (res.gateway?.message) {
        setCheckoutBanner(res.gateway.message);
        toast.info(`Invoice ${res.payment.invoice_number} saved.`);
      } else if (res.payment.status === "submitted") {
        setCheckoutBanner(
          `Payment reference submitted for invoice ${res.payment.invoice_number}. Super Admin will verify and activate your subscription shortly.`,
        );
        toast.success(`Invoice ${res.payment.invoice_number} submitted for verification.`);
      } else {
        setCheckoutBanner(
          `Invoice ${res.payment.invoice_number} created. Pay via ${selectedProviderObj?.label || provider} and submit your transaction reference below.`,
        );
        toast.success(`Invoice ${res.payment.invoice_number} created.`);
      }
      await load();
      await refreshMerchantProfile();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Checkout failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!proofInvoice || !proofRef.trim()) return;
    setProofBusy(true);
    try {
      await subscriptionsApi.submitProof(proofInvoice.id, {
        external_reference: proofRef.trim(),
        payer_note: proofNote.trim(),
      });
      toast.success(`Payment proof submitted for ${proofInvoice.invoice_number}.`);
      setProofInvoice(null);
      setProofRef("");
      setProofNote("");
      await load();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Could not submit payment reference.");
    } finally {
      setProofBusy(false);
    }
  }

  async function handleDowngradeToOrder() {
    setDowngradeBusy(true);
    try {
      const res = await subscriptionsApi.downgrade({
        target_plan_code: "zentro_order",
        target_billing_cycle: selectedCycle,
      });
      toast.success(
        res.effective === "immediate"
          ? "Switched to Zentro Order. All your historical data is preserved."
          : "Scheduled downgrade to Zentro Order at the end of your current billing period.",
      );
      if (res.staff_warning) {
        toast.info(res.staff_warning);
      }
      await load();
      await refreshMerchantProfile();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Could not schedule downgrade.");
    } finally {
      setDowngradeBusy(false);
    }
  }

  async function handleToggleCancel() {
    if (!data) return;
    setCancelBusy(true);
    try {
      const next = !data.entitlements.cancel_at_period_end;
      await subscriptionsApi.toggleCancel(next);
      toast.success(
        next
          ? "Subscription set to stop renewing at the end of the current period."
          : "Subscription renewal restored.",
      );
      await load();
      await refreshMerchantProfile();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Could not update renewal setting.");
    } finally {
      setCancelBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="flex h-72 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !data || !activeMarket) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-center">
        <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-destructive" />
        <p className="text-sm font-semibold text-destructive">{error || "Unable to load billing."}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  const ent = data.entitlements;
  const st = STATUS_STYLE[ent.status] ?? STATUS_STYLE.active;
  const endDateStr = ent.status === "trialing" ? ent.trial_ends_at : ent.current_period_end;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Subscription &amp; Billing
            </h1>
            <p className="text-xs text-muted-foreground">
              Manage your Zentro plan, staff capacity, AI add-on, renewals, and invoices.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Section 1: Current Plan Summary */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">{ent.plan_name}</h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>
                {st.label}
              </span>
              {ent.is_additional_branch && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <Building2 className="h-3 w-3" /> 2nd Branch Rate (60%)
                </span>
              )}
              {ent.launch_offer_applied && ent.launch_offer_slot_number && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <Sparkles className="h-3 w-3" /> Launch Founding Outlet #{ent.launch_offer_slot_number}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {ent.status === "past_due" && ent.grace_period_ends_at
                ? `Grace period active until ${new Date(ent.grace_period_ends_at).toLocaleDateString()} (${ent.grace_days_remaining ?? 0} day(s) left before account is limited).`
                : ent.status === "suspended"
                  ? "Grace period ended. Renew below to reactivate POS and new orders immediately."
                  : endDateStr
                    ? `${ent.status === "trialing" ? "Trial ends" : "Current period ends"} on ${new Date(endDateStr).toLocaleDateString()}${ent.days_remaining !== null ? ` (${ent.days_remaining} day${ent.days_remaining === 1 ? "" : "s"} left)` : ""}.`
                    : "Active subscription."}
            </p>
            {ent.scheduled_plan_name && (
              <p className="text-xs font-medium text-amber-700">
                Scheduled change: moving to <strong>{ent.scheduled_plan_name}</strong> at period end.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ent.plan_code === "zentro_pos" && !ent.scheduled_plan_code && (
              <button
                type="button"
                disabled={downgradeBusy}
                onClick={() => void handleDowngradeToOrder()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                {downgradeBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Switch to Zentro Order
              </button>
            )}
            {ent.status === "active" && (
              <button
                type="button"
                disabled={cancelBusy}
                onClick={() => void handleToggleCancel()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                {cancelBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {ent.cancel_at_period_end ? "Keep renewing" : "Cancel at period end"}
              </button>
            )}
          </div>
        </div>

        {/* Dedicated 14-Day Trial Countdown Strip */}
        {ent.status === "trialing" && (() => {
          const trialInfo = computeCountdown(
            ent.trial_ends_at || ent.current_period_end,
            ent.trial_total_days ?? 14,
            Date.now(),
          );
          if (!trialInfo) return null;
          const daysLeft = ent.days_remaining ?? trialInfo.days;
          const urgent = daysLeft <= 3;
          return (
            <div
              className={`mt-4 rounded-xl border p-3.5 ${
                urgent
                  ? "border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30"
                  : "border-primary/25 bg-primary/5"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 font-bold text-foreground">
                  <Clock className={`h-4 w-4 ${urgent ? "text-amber-600" : "text-primary"}`} />
                  <span>
                    Free trial countdown:{" "}
                    <span className="tabular-nums">
                      {daysLeft} day{daysLeft === 1 ? "" : "s"} left
                    </span>{" "}
                    <span className="font-medium text-muted-foreground">
                      ({formatTimeLeft(trialInfo)})
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                  Day {trialInfo.elapsedDays} of {trialInfo.totalDays} · Expires{" "}
                  {trialInfo.expiresLabel}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${
                    urgent ? "bg-amber-500" : "bg-primary"
                  }`}
                  style={{ width: `${Math.max(7, trialInfo.progressPct)}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* 3 Usage KPI cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Staff Logins</span>
              <Users className="h-4 w-4 text-primary" />
            </div>
            <p className="numeric mt-1.5 text-xl font-bold text-foreground">
              {ent.limits.active_staff_count} / {ent.limits.max_staff_logins}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${
                  ent.limits.active_staff_count >= ent.limits.max_staff_logins
                    ? "bg-amber-500"
                    : "bg-primary"
                }`}
                style={{
                  width: `${Math.min(100, (ent.limits.active_staff_count / Math.max(1, ent.limits.max_staff_logins)) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {ent.limits.staff_slots_remaining} slot{ent.limits.staff_slots_remaining === 1 ? "" : "s"} remaining
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">AI Assistant Add-on</span>
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-foreground">
              {ent.ai.enabled ? `${ent.ai.used_this_month} / ${ent.ai.monthly_limit}` : "Coming Soon"}
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {ent.ai.enabled
                ? `${ent.ai.remaining_this_month} AI requests left this month`
                : "Optional AI Assistant add-on is launching soon"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Tables &amp; Menu Items</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-foreground">Unlimited</p>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              All core modules included with no module add-ons
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Plan Selection & Live Checkout */}
      <div className="space-y-4">
        {/* Market + Cycle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">Market:</span>
            {data.catalog.markets.map((m) => (
              <button
                key={m.market_code}
                type="button"
                onClick={() => setMarketCode(m.market_code)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeMarket.market_code === m.market_code
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {m.market_name} ({m.currency_code})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">Billing:</span>
            {availableCycles.map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setSelectedCycle(cycle)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCycle === cycle
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {CYCLE_LABELS[cycle]}
                {cycle === "yearly" ? " · Best Value" : ""}
              </button>
            ))}
          </div>
        </div>

        {activeMarket.yearly_billing_note && (
          <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              {activeMarket.yearly_billing_note}{" "}
              {activeMarket.launch_offer_enabled && activeMarket.launch_slots_remaining > 0 && (
                <strong>
                  Launch offer: {activeMarket.launch_slots_remaining} of{" "}
                  {activeMarket.launch_offer_quota} Year-1 discount slots left.
                </strong>
              )}
            </span>
          </div>
        )}

        {/* Two Plan Cards */}
        <div className="grid gap-4 lg:grid-cols-2">
          {data.catalog.plans.map((plan) => {
            const price = findPrice(plan.code, selectedCycle);
            const isSelected = selectedPlanCode === plan.code;
            const isCurrent = ent.plan_code === plan.code;
            const irdBlocked = Boolean(
              plan.includes_pos &&
                activeMarket.pos_requires_regulatory_approval &&
                !activeMarket.pos_regulatory_approved &&
                !ent.ird.has_override,
            );
            const showLaunch = Boolean(
              activeMarket.launch_offer_enabled &&
                selectedCycle === "yearly" &&
                price?.launch_year_one_amount &&
                !ent.launch_offer_applied &&
                activeMarket.launch_slots_remaining > 0,
            );

            return (
              <div
                key={plan.code}
                onClick={() => setSelectedPlanCode(plan.code)}
                className={`cursor-pointer rounded-2xl border-2 bg-card p-5 transition-all ${
                  isSelected
                    ? "border-primary shadow-sm"
                    : "border-border hover:border-primary/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                      {isCurrent && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                          Current
                        </span>
                      )}
                      {plan.includes_pos && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          With POS
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{plan.tagline}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    {price ? (
                      <>
                        {showLaunch && price.launch_year_one_amount ? (
                          <div>
                            <span className="text-xs text-muted-foreground line-through">
                              {fmtMoney(activeMarket.currency_symbol, price.amount)}
                            </span>
                            <p className="numeric text-xl font-extrabold text-primary">
                              {fmtMoney(activeMarket.currency_symbol, price.launch_year_one_amount)}
                            </p>
                            <p className="text-[10px] font-semibold text-amber-700">
                              Year 1 Launch · then {fmtMoney(activeMarket.currency_symbol, price.amount)}/yr
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="numeric text-xl font-extrabold text-foreground">
                              {fmtMoney(activeMarket.currency_symbol, price.amount)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              per {CYCLE_LABELS[selectedCycle].toLowerCase()} ·{" "}
                              {activeMarket.tax_handled_externally
                                ? `${activeMarket.tax_label} extra`
                                : `+ ${activeMarket.tax_rate_percent}% ${activeMarket.tax_label}`}
                            </p>
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not available</span>
                    )}
                  </div>
                </div>

                {/* Staff & Fair Use */}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-lg bg-muted px-2.5 py-1 font-semibold text-foreground">
                    Up to {plan.max_staff_logins} staff logins
                  </span>
                  <span className="rounded-lg bg-muted px-2.5 py-1 text-muted-foreground">
                    Unlimited tables &amp; menu items
                  </span>
                </div>

                {/* IRD notice for Nepal POS when gate is active */}
                {irdBlocked && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-bold">Nepal IRD Compliance Check Active</p>
                      <p className="mt-0.5">{activeMarket.pos_regulatory_notice}</p>
                    </div>
                  </div>
                )}

                {/* Feature Checklist */}
                <ul className="mt-4 space-y-1.5 border-t border-border pt-3.5 text-xs">
                  {FEATURE_ROWS.map((row) => {
                    const included = plan.features[row.key];
                    return (
                      <li key={row.key} className="flex items-start gap-2">
                        {included ? (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
                        )}
                        <span
                          className={
                            included
                              ? row.isPosOnly
                                ? "font-semibold text-foreground"
                                : "text-foreground"
                              : "text-muted-foreground/60 line-through"
                          }
                        >
                          {row.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Add-on + Quote Breakdown + Checkout Form */}
        <form
          onSubmit={handleCheckout}
          className="grid gap-5 rounded-2xl border border-border bg-card p-5 lg:grid-cols-12"
        >
          {/* Left: Add-on + Payment Provider + Reference */}
          <div className="space-y-4 lg:col-span-7">
            <h3 className="text-base font-bold text-foreground">Configure &amp; Pay</h3>

            {/* Optional AI Assistant Add-on — Coming Soon */}
            <div className="flex items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/40 p-3.5 opacity-85">
              <div className="flex items-start gap-2.5">
                <Bot className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">AI Assistant Add-on</p>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                      Coming Soon
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    AI insights &amp; chat assistant with monthly fair-use cap is launching soon.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={false}
                disabled
                aria-label="AI Assistant Add-on coming soon"
                className="mt-1 size-4 cursor-not-allowed accent-primary opacity-50"
              />
            </div>

            {/* Payment Provider Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Payment Method ({activeMarket.market_name})
              </p>
              <div className="flex flex-wrap gap-2">
                {activeMarket.providers.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setProvider(p.code)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      provider === p.code
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {selectedProviderObj && (
                <div className="rounded-xl border border-border bg-muted/35 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">{selectedProviderObj.instructions}</p>
                  {selectedProviderObj.mode === "manual_verification" &&
                    Object.keys(selectedProviderObj.account_details).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                        {Object.entries(selectedProviderObj.account_details).map(([k, v]) =>
                          Boolean(v) ? (
                            <span key={k}>
                              <strong className="capitalize text-foreground">
                                {k.replace(/_/g, " ")}:
                              </strong>{" "}
                              {String(v)}
                            </span>
                          ) : null,
                        )}
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Manual Reference Fields for Fonepay / eSewa / Bank Transfer */}
            {isManualProvider && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Transaction / Reference ID (optional now, can submit later)
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. FP-20270102-8842"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Note for verification team (optional)
                  </label>
                  <input
                    type="text"
                    value={payerNote}
                    onChange={(e) => setPayerNote(e.target.value)}
                    placeholder="Account name or remarks"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Mandatory Written Launch Renewal Disclosure */}
            {quote?.launch_offer_applied && quote.renewal_disclosure && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <input
                  type="checkbox"
                  checked={launchTermsAck}
                  onChange={(e) => setLaunchTermsAck(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  <strong>Launch Offer Terms (Required):</strong> {quote.renewal_disclosure}
                </span>
              </label>
            )}

            {quote?.warnings && quote.warnings.length > 0 && (
              <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                {quote.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            {checkoutBanner && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                {checkoutBanner}
              </div>
            )}
          </div>

          {/* Right: Live Quote Summary */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-background p-4 lg:col-span-5">
            <div>
              <h4 className="text-sm font-bold text-foreground">Order Summary</h4>
              {quoteLoading ? (
                <div className="flex h-36 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : quoteError ? (
                <p className="mt-3 text-xs text-destructive">{quoteError}</p>
              ) : quote ? (
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      {quote.plan_name} ({CYCLE_LABELS[quote.billing_cycle]})
                    </dt>
                    <dd className="numeric font-semibold text-foreground">
                      {fmtMoney(quote.currency_symbol, quote.base_plan_amount)}
                    </dd>
                  </div>
                  {Number(quote.launch_discount_amount) > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Year-1 Launch Discount</dt>
                      <dd className="numeric font-semibold">
                        −{fmtMoney(quote.currency_symbol, quote.launch_discount_amount)}
                      </dd>
                    </div>
                  )}
                  {Number(quote.branch_discount_amount) > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Additional Branch Discount ({quote.branch_discount_percent}%)</dt>
                      <dd className="numeric font-semibold">
                        −{fmtMoney(quote.currency_symbol, quote.branch_discount_amount)}
                      </dd>
                    </div>
                  )}
                  {Number(quote.proration_credit_amount) > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Unused Order Period Credit</dt>
                      <dd className="numeric font-semibold">
                        −{fmtMoney(quote.currency_symbol, quote.proration_credit_amount)}
                      </dd>
                    </div>
                  )}
                  {Number(quote.setup_fee_amount) > 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">One-time Setup Fee</dt>
                      <dd className="numeric font-semibold text-foreground">
                        {fmtMoney(quote.currency_symbol, quote.setup_fee_amount)}
                      </dd>
                    </div>
                  ) : quote.setup_fee_waived ? (
                    <div className="flex justify-between text-emerald-700">
                      <dt>One-time Setup Fee</dt>
                      <dd className="font-semibold">FREE (Yearly)</dd>
                    </div>
                  ) : null}
                  {Number(quote.ai_addon_amount) > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        AI Assistant ({quote.cycle_months} mo)
                      </dt>
                      <dd className="numeric font-semibold text-foreground">
                        {fmtMoney(quote.currency_symbol, quote.ai_addon_amount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-border pt-2">
                    <dt className="text-muted-foreground">Subtotal (before tax)</dt>
                    <dd className="numeric font-semibold text-foreground">
                      {fmtMoney(quote.currency_symbol, quote.subtotal_amount)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      {quote.tax_handled_externally
                        ? `${quote.tax_label} (calculated at MoR checkout)`
                        : `${quote.tax_label} (${quote.tax_rate_percent}%)`}
                    </dt>
                    <dd className="numeric font-semibold text-foreground">
                      {quote.tax_handled_externally
                        ? "Extra"
                        : fmtMoney(quote.currency_symbol, quote.tax_amount)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2.5 text-sm font-extrabold text-foreground">
                    <dt>Total Payable</dt>
                    <dd className="numeric">
                      {fmtMoney(quote.currency_symbol, quote.total_amount)}
                    </dd>
                  </div>
                </dl>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                quoteLoading ||
                !quote ||
                quote.ird_blocked ||
                (quote.launch_offer_applied && !launchTermsAck)
              }
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {quote?.ird_blocked
                ? "Blocked Pending Nepal IRD Approval"
                : isManualProvider
                  ? reference.trim()
                    ? "Submit Payment for Verification"
                    : "Generate Invoice"
                  : `Continue with ${selectedProviderObj?.label || provider}`}
            </button>
          </div>
        </form>
      </div>

      {/* Section 3: Invoices & Payment Verification History */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">Invoices &amp; Payment History</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {data.payments.length} invoice{data.payments.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Inline Proof Submission Drawer */}
        {proofInvoice && (
          <form
            onSubmit={handleSubmitProof}
            className="mb-4 space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-foreground">
                Submit Payment Reference for {proofInvoice.invoice_number} (
                {proofInvoice.currency_code} {proofInvoice.total_amount})
              </p>
              <button
                type="button"
                onClick={() => setProofInvoice(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                required
                value={proofRef}
                onChange={(e) => setProofRef(e.target.value)}
                placeholder="Fonepay / eSewa / Bank reference ID *"
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
              />
              <input
                type="text"
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="Optional note"
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProofInvoice(null)}
                className="h-9 rounded-xl border border-border px-3 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={proofBusy || !proofRef.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-50"
              >
                {proofBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit for Verification
              </button>
            </div>
          </form>
        )}

        {data.payments.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No invoices yet. Select a plan above when you’re ready to subscribe or renew.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="p-2.5 font-semibold">Invoice</th>
                  <th className="p-2.5 font-semibold">Plan &amp; Cycle</th>
                  <th className="p-2.5 font-semibold">Provider</th>
                  <th className="p-2.5 font-semibold">Total</th>
                  <th className="p-2.5 font-semibold">Status</th>
                  <th className="p-2.5 font-semibold">Date</th>
                  <th className="p-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.payments.map((p) => {
                  const pst = PAYMENT_STATUS_STYLE[p.status] ?? PAYMENT_STATUS_STYLE.pending;
                  return (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="p-2.5 font-mono font-semibold text-foreground">
                        {p.invoice_number}
                        {p.external_reference && (
                          <span className="block text-[10px] font-normal text-muted-foreground">
                            Ref: {p.external_reference}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <span className="font-semibold text-foreground">{p.target_plan_name}</span>{" "}
                        <span className="capitalize text-muted-foreground">
                          ({p.target_billing_cycle})
                        </span>
                        {p.include_ai_addon && (
                          <span className="ml-1.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            +AI
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 capitalize text-muted-foreground">
                        {p.provider.replace(/_/g, " ")}
                      </td>
                      <td className="numeric p-2.5 font-bold text-foreground">
                        {p.currency_code} {Number(p.total_amount).toLocaleString()}
                      </td>
                      <td className="p-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${pst.cls}`}>
                          {pst.label}
                        </span>
                        {p.rejection_reason && (
                          <span className="block mt-0.5 text-[10px] text-rose-600">
                            {p.rejection_reason}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-muted-foreground">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-2.5 text-right">
                        {(p.status === "pending" || p.status === "rejected") &&
                        ["fonepay", "esewa", "bank_transfer"].includes(p.provider) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setProofInvoice(p);
                              setProofRef(p.external_reference || "");
                              setProofNote(p.payer_note || "");
                            }}
                            className="font-semibold text-primary hover:underline"
                          >
                            {p.status === "rejected" ? "Resubmit ref" : "Submit ref"}
                          </button>
                        ) : p.provider_checkout_url && p.status === "pending" ? (
                          <a
                            href={p.provider_checkout_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                          >
                            Pay <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 4: Recent Subscription Activity */}
      {data.events.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">Subscription Activity Log</h2>
          </div>
          <ul className="divide-y divide-border/50 text-xs">
            {data.events.slice(0, 8).map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-foreground">{ev.summary}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
