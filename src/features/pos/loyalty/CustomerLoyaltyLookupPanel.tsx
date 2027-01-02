import { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Flame,
  Gift,
  History,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Stamp,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { posCreateCustomer, posSearchCustomers, type PosCustomer } from "../api";
import {
  posConfirmPunchCard,
  posGetCustomerLoyaltyCards,
  posGiveLoyaltyPunch,
  type PosCustomerLoyaltyProfile,
  type PosCustomerPunchCardItem,
} from "../api/loyalty";
import { usePosStore } from "../store";
import type { MerchantPunchCard } from "@/shared/types/api.types";

const TIER_BADGE: Record<string, string> = {
  platinum: "bg-slate-900 text-amber-300 border-amber-400/40",
  gold: "bg-amber-100 text-amber-900 border-amber-300",
  silver: "bg-slate-100 text-slate-700 border-slate-300",
  bronze: "bg-orange-100 text-orange-800 border-orange-200",
};

const EVENT_LABEL: Record<string, { label: string; cls: string }> = {
  STARTED: { label: "Started", cls: "bg-teal-50 text-teal-700 border-teal-200" },
  PUNCHED: { label: "Punch", cls: "bg-primary/10 text-primary border-primary/20" },
  COMPLETED: { label: "Completed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REDEEMED: { label: "Claimed", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

interface Props {
  canManageRewards: boolean;
  onPunchRecorded?: () => void;
}

export default function CustomerLoyaltyLookupPanel({ canManageRewards, onPunchRecorded }: Props) {
  const currentWorker = usePosStore((s) => s.currentWorker);

  // Customer search
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PosCustomer[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Walk-in registration
  const [showRegister, setShowRegister] = useState(false);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Selected customer loyalty profile
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [profile, setProfile] = useState<PosCustomerLoyaltyProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Per-card punch controls
  const [punchCounts, setPunchCounts] = useState<Record<string, number>>({});
  const [punchNotes, setPunchNotes] = useState<Record<string, string>>({});
  const [punchingCardId, setPunchingCardId] = useState<string | null>(null);
  const [confirmingProofId, setConfirmingProofId] = useState<number | null>(null);

  const loadCustomerProfile = useCallback(
    async (customerId: number) => {
      setLoadingProfile(true);
      setProfileError(null);
      try {
        const data = await posGetCustomerLoyaltyCards(customerId, currentWorker?.id);
        setProfile(data);
      } catch (e: unknown) {
        setProfileError((e as Error).message || "Could not load customer loyalty cards.");
      } finally {
        setLoadingProfile(false);
      }
    },
    [currentWorker?.id],
  );

  // Debounced search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const list = await posSearchCustomers(trimmed, controller.signal);
        setResults(list);
      } catch (e: unknown) {
        if ((e as Error).name !== "AbortError") {
          setSearchError((e as Error).message || "Search failed.");
        }
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleSelectCustomer(customer: PosCustomer) {
    setSelectedId(customer.id);
    setResults([]);
    setQuery("");
    setShowRegister(false);
    void loadCustomerProfile(customer.id);
  }

  async function handleRegisterCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!regName.trim() || (!regPhone.trim() && !regEmail.trim())) return;
    setRegBusy(true);
    setRegError(null);
    try {
      const created = await posCreateCustomer({
        full_name: regName.trim(),
        phone: regPhone.trim() || undefined,
        email: regEmail.trim() || undefined,
      });
      toast.success(`${created.full_name} added to loyalty.`);
      setRegName("");
      setRegPhone("");
      setRegEmail("");
      setShowRegister(false);
      handleSelectCustomer(created);
    } catch (err: unknown) {
      setRegError((err as Error).message || "Could not create customer.");
    } finally {
      setRegBusy(false);
    }
  }

  async function handleGivePunch(template: MerchantPunchCard) {
    if (!profile) return;
    const key = String(template.id);
    const count = punchCounts[key] ?? 1;
    const note = (punchNotes[key] ?? "").trim();

    setPunchingCardId(key);
    try {
      const res = await posGiveLoyaltyPunch({
        customer_id: profile.customer.id,
        punch_card_id: template.id,
        count,
        note: note || undefined,
        worker_id: currentWorker?.id,
      });
      if (res.is_completed) {
        toast.success(
          `${res.customer_name} completed "${res.punch_card_name}"! Reward unlocked: ${res.reward_text}`,
        );
      } else {
        toast.success(
          `+${res.punches_added} punch${res.punches_added === 1 ? "" : "es"} added (${res.current_stamps}/${res.stamps_required}) for ${res.customer_name}.`,
        );
      }
      setPunchCounts((prev) => ({ ...prev, [key]: 1 }));
      setPunchNotes((prev) => ({ ...prev, [key]: "" }));
      await loadCustomerProfile(profile.customer.id);
      onPunchRecorded?.();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Could not award punch.");
    } finally {
      setPunchingCardId(null);
    }
  }

  async function handleConfirmCompletedCard(card: PosCustomerPunchCardItem) {
    if (!card.proof_code || !currentWorker) return;
    setConfirmingProofId(card.id);
    try {
      const res = await posConfirmPunchCard(card.proof_code, currentWorker.id);
      toast.success(`${res.customer_name}'s reward (${res.reward_text}) confirmed!`);
      if (profile) {
        await loadCustomerProfile(profile.customer.id);
      }
      onPunchRecorded?.();
    } catch (err: unknown) {
      toast.error((err as Error).message || "Could not confirm proof code.");
    } finally {
      setConfirmingProofId(null);
    }
  }

  function findActiveCardForTemplate(templateId: string): PosCustomerPunchCardItem | undefined {
    return profile?.active_cards.find((c) => String(c.punch_card_id) === String(templateId));
  }

  return (
    <div className="space-y-5">
      {/* Search & Walk-in Customer Bar */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer by name, phone, email, membership # (CAF-...) or QR token..."
              aria-label="Search customer loyalty card"
              className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults([]);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowRegister((v) => !v)}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <UserPlus className="h-4 w-4 text-primary" />
            <span>{showRegister ? "Close Form" : "New Customer"}</span>
          </button>
        </div>

        {/* Search results dropdown */}
        {searching && (
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Searching customers...
          </div>
        )}
        {searchError && <p className="mt-3 text-xs text-destructive">{searchError}</p>}
        {!searching && query.trim().length >= 2 && results.length === 0 && !searchError && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
            <span>No customer found for “{query.trim()}”.</span>
            <button
              type="button"
              onClick={() => {
                setShowRegister(true);
                if (/^\+?\d[\d\s-]{5,}$/.test(query.trim())) setRegPhone(query.trim());
                else if (query.includes("@")) setRegEmail(query.trim());
                else setRegName(query.trim());
              }}
              className="font-semibold text-primary hover:underline"
            >
              + Register walk-in customer
            </button>
          </div>
        )}
        {results.length > 0 && (
          <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {results.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => handleSelectCustomer(c)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-muted/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      {(c.full_name || c.email || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {c.full_name || c.email}
                        </span>
                        {c.membership_number && (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {c.membership_number}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {[c.phone, c.email].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-foreground">
                      {c.loyalty_points.toLocaleString()} pts
                    </p>
                    <p className="text-[11px] capitalize text-muted-foreground">
                      {c.tier} · {c.total_orders} visit{c.total_orders === 1 ? "" : "s"}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Quick Register Walk-in Customer */}
        {showRegister && (
          <form
            onSubmit={handleRegisterCustomer}
            className="mt-4 space-y-3 rounded-xl border border-border bg-muted/30 p-4"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Register Walk-in Loyalty Member
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Full name *"
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Phone number"
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Email (optional if phone set)"
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            {regError && <p className="text-xs text-destructive">{regError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                className="h-9 rounded-xl border border-border px-3.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={regBusy || !regName.trim() || (!regPhone.trim() && !regEmail.trim())}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-40"
              >
                {regBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save &amp; Open Loyalty Card
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Empty prompt before selecting a customer */}
      {!selectedId && !loadingProfile && (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Stamp className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-foreground">
            Look up a customer to check cards or give a punch
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            Search by phone number, name, email, membership ID, or scan a membership QR code above
            to view points, inspect punch progress, and stamp their card.
          </p>
        </div>
      )}

      {/* Loading customer profile */}
      {loadingProfile && !profile && (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-border bg-card">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {profileError && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {profileError}
        </div>
      )}

      {/* Selected customer loyalty dashboard */}
      {profile && (
        <div className="space-y-5">
          {/* Customer Summary Banner */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">
                  {profile.customer.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-foreground">
                      {profile.customer.full_name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                        TIER_BADGE[profile.wallet.tier_level] ?? TIER_BADGE.bronze
                      }`}
                    >
                      <Award className="h-3 w-3" />
                      {profile.wallet.tier_level}
                    </span>
                    {profile.customer.membership_number && (
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                        {profile.customer.membership_number}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[profile.customer.phone, profile.customer.email].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadCustomerProfile(profile.customer.id)}
                  disabled={loadingProfile}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingProfile ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setProfile(null);
                    searchInputRef.current?.focus();
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            {/* 4 KPI tiles */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Points Balance
                </p>
                <p className="numeric mt-1 text-xl font-bold text-primary">
                  {profile.wallet.points_balance.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Lifetime Points
                </p>
                <p className="numeric mt-1 text-xl font-bold text-foreground">
                  {profile.wallet.lifetime_points.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Visits / Orders
                </p>
                <p className="numeric mt-1 text-xl font-bold text-foreground">
                  {profile.wallet.order_count}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Visit Streak
                </p>
                <p className="numeric mt-1 flex items-center gap-1 text-xl font-bold text-foreground">
                  <Flame className="h-4 w-4 text-amber-500" />
                  {profile.wallet.streak_days}d
                </p>
              </div>
            </div>
          </div>

          {/* Ready-to-Claim Completed Punch Cards */}
          {profile.completed_cards.length > 0 && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="mb-3 flex items-center gap-2">
                <Gift className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Ready to Claim ({profile.completed_cards.length})
                </h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.completed_cards.map((card) => (
                  <div
                    key={card.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-card p-3.5 dark:border-emerald-800/70"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-foreground">{card.punch_card_name}</p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          {card.current_stamps}/{card.stamps_required} Full
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Reward: {card.reward_text}
                      </p>
                      {card.proof_code && !card.proof_code_used ? (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          Proof code:{" "}
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-bold text-foreground">
                            {card.proof_code}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          Ask the customer to tap Claim in their app to generate their 6-character
                          proof code.
                        </p>
                      )}
                    </div>
                    {card.proof_code && !card.proof_code_used && (
                      canManageRewards ? (
                        <button
                          type="button"
                          disabled={confirmingProofId === card.id}
                          onClick={() => void handleConfirmCompletedCard(card)}
                          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {confirmingProofId === card.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          Confirm &amp; Hand Over Reward
                        </button>
                      ) : (
                        <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                          Confirming free rewards requires Manage Rewards &amp; Loyalty permission.
                        </p>
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Punch Cards & Manual Punch Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground">Loyalty Punch Cards</h3>
                <p className="text-xs text-muted-foreground">
                  Inspect stamp progress and award punches directly at the counter.
                </p>
              </div>
            </div>

            {profile.templates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <p className="text-sm font-medium text-foreground">No active punch cards yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a punch card template in the Punch Cards tab to start awarding stamps.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {profile.templates.map((tpl) => {
                  const key = String(tpl.id);
                  const active = findActiveCardForTemplate(key);
                  const currentStamps = active?.current_stamps ?? 0;
                  const required = tpl.stamps_required;
                  const remaining = Math.max(1, required - currentStamps);
                  const maxGrant = Math.min(10, remaining);
                  const selectedCount = Math.min(punchCounts[key] ?? 1, maxGrant);
                  const isBusy = punchingCardId === key;

                  return (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{tpl.stamp_icon || "☕"}</span>
                              <h4 className="truncate text-base font-bold text-foreground">
                                {tpl.name}
                              </h4>
                            </div>
                            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-primary">
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              Reward: {tpl.reward_text}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                            {currentStamps} / {required}
                          </span>
                        </div>

                        {/* Visual stamp circles */}
                        <div className="mt-4 flex flex-wrap gap-2">
                          {Array.from({ length: required }).map((_, idx) => {
                            const filled = idx < currentStamps;
                            const willFill = !filled && idx < currentStamps + selectedCount;
                            return (
                              <div
                                key={idx}
                                title={
                                  filled
                                    ? `Stamp ${idx + 1} earned`
                                    : willFill
                                      ? `Stamp ${idx + 1} (about to award)`
                                      : `Stamp ${idx + 1} remaining`
                                }
                                className={`grid size-9 place-items-center rounded-full border-2 text-sm transition-all ${
                                  filled
                                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                    : willFill
                                      ? "border-dashed border-primary bg-primary/15 text-primary"
                                      : "border-dashed border-border bg-muted/40 text-muted-foreground/40"
                                }`}
                              >
                                {filled ? (
                                  <span>{tpl.stamp_icon || "✓"}</span>
                                ) : (
                                  <span className="text-[11px] font-bold">{idx + 1}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Punch action controls */}
                      <div className="mt-4 space-y-2.5 border-t border-border pt-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Count stepper */}
                          <div className="inline-flex h-10 items-center rounded-xl border border-border bg-background">
                            <button
                              type="button"
                              disabled={isBusy || selectedCount <= 1}
                              onClick={() =>
                                setPunchCounts((prev) => ({
                                  ...prev,
                                  [key]: Math.max(1, selectedCount - 1),
                                }))
                              }
                              aria-label="Decrease punch count"
                              className="grid h-full w-9 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="numeric w-8 text-center text-sm font-bold text-foreground">
                              {selectedCount}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy || selectedCount >= maxGrant}
                              onClick={() =>
                                setPunchCounts((prev) => ({
                                  ...prev,
                                  [key]: Math.min(maxGrant, selectedCount + 1),
                                }))
                              }
                              aria-label="Increase punch count"
                              className="grid h-full w-9 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <input
                            type="text"
                            maxLength={120}
                            value={punchNotes[key] ?? ""}
                            onChange={(e) =>
                              setPunchNotes((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder="Optional note (e.g. Walk-in coffee)"
                            className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                          />

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleGivePunch(tpl)}
                            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition-colors hover:bg-(--primary-hover) disabled:opacity-40"
                          >
                            {isBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Stamp className="h-4 w-4" />
                            )}
                            <span>
                              Give {selectedCount > 1 ? `${selectedCount} Punches` : "Punch"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Customer Recent Activity */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Recent Stamp Events */}
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <Stamp className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Recent Stamp History</h3>
              </div>
              {profile.recent_events.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No punch activity for this customer yet.
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {profile.recent_events.map((ev) => {
                    const meta = EVENT_LABEL[ev.event_type] ?? EVENT_LABEL.PUNCHED;
                    return (
                      <li key={ev.id} className="flex items-start justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${meta.cls}`}
                            >
                              {meta.label}
                            </span>
                            <span className="truncate text-xs font-semibold text-foreground">
                              {ev.card_name}
                            </span>
                            {ev.stamp_number != null && ev.event_type === "PUNCHED" && (
                              <span className="text-[11px] text-muted-foreground">
                                #{ev.stamp_number}/{ev.stamps_required}
                              </span>
                            )}
                          </div>
                          {ev.note && (
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {ev.note}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {new Date(ev.created_at).toLocaleDateString()}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Recent Point Transactions */}
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Recent Points Activity</h3>
              </div>
              {profile.recent_transactions.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No point transactions for this customer yet.
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {profile.recent_transactions.map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold capitalize text-foreground">
                          {tx.transaction_type.toLowerCase().replace(/_/g, " ")}
                        </p>
                        {tx.description && (
                          <p className="truncate text-[11px] text-muted-foreground">
                            {tx.description}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`numeric text-xs font-bold ${
                            tx.points >= 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {tx.points > 0 ? "+" : ""}
                          {tx.points} pts
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Bal: {tx.balance_after}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
