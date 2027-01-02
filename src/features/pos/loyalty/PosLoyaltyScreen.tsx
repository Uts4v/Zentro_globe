import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Gift,
  History,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Stamp,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { loyaltyApi } from "@/features/loyalty-engine/api/rewards";
import { missionApi } from "@/features/missions/api/missions";
import { menuApi } from "@/features/catalog/api/menu";
import { punchCardApi } from "@/features/punch-cards/api/punch-cards";
import { MissionModal } from "@/features/missions/components/MissionModal";
import { RewardModal } from "@/features/rewards/components/RewardModal";
import { PunchCardModal } from "@/features/punch-cards/components/PunchCardModal";
import { PunchCardHistorySection } from "@/features/punch-cards/components/PunchCardHistorySection";
import {
  formatMissionTarget,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { Chip, EmptyState, ErrorBanner, IconBtn, Toggle } from "@/shared/components/LoyaltyShared";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { useAuth } from "@/shared/lib/auth";
import type { MenuItem, MerchantPunchCard, Mission, Reward } from "@/shared/types/api.types";
import { posLoyaltyTransactions, type PosPointTransaction } from "../api/loyalty";
import { usePosStore } from "../store";
import PunchCardRedeemTab from "../register/redeem/PunchCardRedeemTab";
import RewardRedeemTab from "../register/redeem/RewardRedeemTab";
import CustomerLoyaltyLookupPanel from "./CustomerLoyaltyLookupPanel";

type LoyaltyTab = "check_punch" | "punch_cards" | "rewards" | "missions" | "transactions";

const TABS: { id: LoyaltyTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: "check_punch", label: "Check & Punch", icon: Stamp },
    { id: "punch_cards", label: "Punch Cards", icon: Gift },
    { id: "rewards", label: "Rewards", icon: Trophy },
    { id: "missions", label: "Missions", icon: Target },
    { id: "transactions", label: "Transactions", icon: History },
  ];

export default function PosLoyaltyScreen() {
  const currentWorker = usePosStore((s) => s.currentWorker);
  const posMerchant = usePosStore((s) => s.merchant);
  const { merchantProfile } = useAuth();
  const currencySymbol =
    (posMerchant as { currency_symbol?: string } | null)?.currency_symbol ||
    merchantProfile?.currency_symbol ||
    "Rs";

  const canAccessLoyalty = hasStaffPermission("loyalty.access");
  const canManageRewards = hasStaffPermission("rewards.manage");

  const [tab, setTab] = useState<LoyaltyTab>("check_punch");
  const [historyKey, setHistoryKey] = useState(0);

  // Missions
  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(false);
  const [missionsError, setMissionsError] = useState("");
  const [missionModal, setMissionModal] = useState<"new" | Mission | null>(null);
  const [missionSaving, setMissionSaving] = useState(false);

  // Rewards
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [rewardsLoading, setRewardsLoading] = useState(false);
  const [rewardsError, setRewardsError] = useState("");
  const [rewardModal, setRewardModal] = useState<"new" | Reward | null>(null);
  const [rewardSaving, setRewardSaving] = useState(false);

  // Punch Cards
  const [punchCards, setPunchCards] = useState<MerchantPunchCard[]>([]);
  const [punchCardsLoading, setPunchCardsLoading] = useState(false);
  const [punchCardsError, setPunchCardsError] = useState("");
  const [punchCardModal, setPunchCardModal] = useState<"new" | MerchantPunchCard | null>(null);
  const [punchCardSaving, setPunchCardSaving] = useState(false);

  // Transactions
  const [transactions, setTransactions] = useState<PosPointTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState("");

  // Menu items (only needed when creating/editing missions or rewards)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  const loadPunchCards = useCallback(async () => {
    setPunchCardsLoading(true);
    setPunchCardsError("");
    try {
      setPunchCards(await punchCardApi.merchantList());
    } catch (e: unknown) {
      setPunchCardsError((e as Error).message || "Failed to load punch cards.");
    } finally {
      setPunchCardsLoading(false);
    }
  }, []);

  const loadRewards = useCallback(async () => {
    setRewardsLoading(true);
    setRewardsError("");
    try {
      setRewards(await loyaltyApi.getRewards());
    } catch (e: unknown) {
      setRewardsError((e as Error).message || "Failed to load rewards.");
    } finally {
      setRewardsLoading(false);
    }
  }, []);

  const loadMissions = useCallback(async () => {
    setMissionsLoading(true);
    setMissionsError("");
    try {
      setMissions(await missionApi.merchantMissions());
    } catch (e: unknown) {
      setMissionsError((e as Error).message || "Failed to load missions.");
    } finally {
      setMissionsLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setTransactionsLoading(true);
    setTransactionsError("");
    try {
      setTransactions(await posLoyaltyTransactions(50));
    } catch (e: unknown) {
      setTransactionsError((e as Error).message || "Failed to load transactions.");
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canAccessLoyalty) return;
    if (tab === "punch_cards") void loadPunchCards();
    if (tab === "rewards") void loadRewards();
    if (tab === "missions") void loadMissions();
    if (tab === "transactions") void loadTransactions();
  }, [tab, canAccessLoyalty, loadPunchCards, loadRewards, loadMissions, loadTransactions]);

  useEffect(() => {
    if (!canAccessLoyalty || !canManageRewards) return;
    menuApi
      .myItems()
      .then(setMenuItems)
      .catch(() => {});
  }, [canAccessLoyalty, canManageRewards]);

  // ── CRUD handlers (available when role has rewards.manage) ──
  async function saveMission(
    data: Omit<Mission, "id" | "merchant_id" | "created_at" | "linked_menu_item_name">,
  ) {
    setMissionSaving(true);
    setMissionsError("");
    try {
      if (typeof missionModal === "object" && missionModal !== null) {
        const updated = await missionApi.update(missionModal.id, data);
        setMissions((ms) => ms.map((m) => (m.id === updated.id ? updated : m)));
      } else {
        const created = await missionApi.create(data);
        setMissions((ms) => [created, ...ms]);
      }
      setMissionModal(null);
    } catch (e: unknown) {
      setMissionsError((e as Error).message);
    } finally {
      setMissionSaving(false);
    }
  }

  async function deleteMission(id: string) {
    try {
      await missionApi.delete(id);
      setMissions((ms) => ms.filter((m) => m.id !== id));
    } catch (e: unknown) {
      setMissionsError((e as Error).message);
    }
  }

  async function toggleMission(m: Mission) {
    try {
      const updated = await missionApi.update(m.id, { is_active: !m.is_active });
      setMissions((ms) => ms.map((x) => (x.id === m.id ? updated : x)));
    } catch (e: unknown) {
      setMissionsError((e as Error).message);
    }
  }

  async function saveReward(
    data: Omit<Reward, "id" | "merchant_id" | "created_at" | "linked_menu_item_name">,
  ) {
    setRewardSaving(true);
    setRewardsError("");
    try {
      if (typeof rewardModal === "object" && rewardModal !== null) {
        const updated = await loyaltyApi.updateReward(rewardModal.id, data);
        setRewards((rs) => rs.map((r) => (r.id === updated.id ? updated : r)));
      } else {
        const created = await loyaltyApi.createReward(data);
        setRewards((rs) => [created, ...rs]);
      }
      setRewardModal(null);
    } catch (e: unknown) {
      setRewardsError((e as Error).message);
    } finally {
      setRewardSaving(false);
    }
  }

  async function deleteReward(id: string) {
    try {
      await loyaltyApi.deleteReward(id);
      setRewards((rs) => rs.filter((r) => r.id !== id));
    } catch (e: unknown) {
      setRewardsError((e as Error).message);
    }
  }

  async function toggleReward(r: Reward) {
    try {
      const updated = await loyaltyApi.updateReward(r.id, { is_active: !r.is_active });
      setRewards((rs) => rs.map((x) => (x.id === r.id ? updated : x)));
    } catch (e: unknown) {
      setRewardsError((e as Error).message);
    }
  }

  async function savePunchCard(data: Partial<MerchantPunchCard>) {
    setPunchCardSaving(true);
    setPunchCardsError("");
    try {
      if (typeof punchCardModal === "object" && punchCardModal !== null) {
        const updated = await punchCardApi.merchantUpdate(punchCardModal.id, data);
        setPunchCards((pcs) => pcs.map((pc) => (pc.id === updated.id ? updated : pc)));
      } else {
        const created = await punchCardApi.merchantCreate(data);
        setPunchCards((pcs) => [created, ...pcs]);
      }
      setPunchCardModal(null);
    } catch (e: unknown) {
      setPunchCardsError((e as Error).message);
    } finally {
      setPunchCardSaving(false);
    }
  }

  async function togglePunchCard(pc: MerchantPunchCard) {
    try {
      const updated = await punchCardApi.merchantUpdate(pc.id, { is_active: !pc.is_active });
      setPunchCards((pcs) => pcs.map((x) => (x.id === pc.id ? updated : x)));
    } catch (e: unknown) {
      setPunchCardsError((e as Error).message);
    }
  }

  if (!canAccessLoyalty) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto mb-3 h-12 w-12 text-amber-500" />
          <h2 className="text-xl font-bold text-foreground">Loyalty Access Restricted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your staff account ({currentWorker?.display_name ?? "Staff"}) does not have permission
            to access POS Loyalty. Ask an administrator to enable{" "}
            <strong className="text-foreground">Access POS loyalty &amp; give punches</strong> for
            your role under Team → Roles &amp; Permissions.
          </p>
          <div className="mt-5 flex justify-center">
            <Link
              to="/pos"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-(--primary-hover)"
            >
              Back to Terminal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 lg:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">Loyalty</h1>
            <p className="text-xs text-muted-foreground">
              Check customer loyalty cards, award punches, and view store loyalty activity.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
            {canManageRewards ? "Full loyalty access" : "Check cards & give punches"}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-muted/40 p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex min-h-[40px] flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
              tab === id
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ── Tab 1: Check Customer Cards & Give Punch ── */}
      {tab === "check_punch" && (
        <CustomerLoyaltyLookupPanel
          canManageRewards={canManageRewards}
          onPunchRecorded={() => setHistoryKey((k) => k + 1)}
        />
      )}

      {/* ── Tab 2: Punch Cards (Confirm proof code + Templates + History) ── */}
      {tab === "punch_cards" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-bold text-foreground">Confirm punch card reward</h2>
            {canManageRewards ? (
              <div className="mt-2">
                <PunchCardRedeemTab />
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Confirming completed punch card reward codes requires{" "}
                <strong className="text-foreground">Manage rewards &amp; loyalty</strong>{" "}
                permission. Ask a manager to confirm free rewards.
              </p>
            )}
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">Card templates</h2>
                <p className="text-xs text-muted-foreground">
                  Digital stamp cards customers earn punches on per order, streak, or counter punch.
                </p>
              </div>
              {canManageRewards && (
                <button
                  type="button"
                  onClick={() => setPunchCardModal("new")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:bg-(--primary-hover)"
                >
                  <Plus className="h-3.5 w-3.5" /> New Card
                </button>
              )}
            </div>

            {punchCardsError && <ErrorBanner message={punchCardsError} />}
            {punchCardsLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : punchCards.length === 0 ? (
              <EmptyState
                icon="🎟️"
                title="No punch cards yet"
                sub={
                  canManageRewards
                    ? "Create your first card template."
                    : "Ask a manager to create a punch card template."
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {punchCards.map((pc) => (
                  <div
                    key={pc.id}
                    className={`rounded-2xl border border-border bg-card p-4 transition-opacity ${
                      pc.is_active ? "" : "opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {pc.stamp_icon || "☕"} {pc.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{pc.reward_text}</p>
                      </div>
                      {canManageRewards && (
                        <IconBtn onClick={() => setPunchCardModal(pc)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </IconBtn>
                      )}
                    </div>
                    <div className="mt-3.5 flex items-center justify-between">
                      <div className="flex gap-2.5">
                        <Chip
                          label="Mode"
                          value={pc.mode === "per_order" ? "Per Order" : "Per Streak"}
                        />
                        <Chip label="Stamps" value={String(pc.stamps_required)} />
                      </div>
                      {canManageRewards ? (
                        <Toggle active={pc.is_active} onToggle={() => togglePunchCard(pc)} />
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            pc.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {pc.is_active ? "Active" : "Paused"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <PunchCardHistorySection key={historyKey} />
        </section>
      )}

      {/* ── Tab 3: Rewards ── */}
      {tab === "rewards" && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-bold text-foreground">Confirm points reward code</h2>
            {canManageRewards ? (
              <div className="mt-2">
                <RewardRedeemTab />
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Confirming customer reward codes requires{" "}
                <strong className="text-foreground">Manage rewards &amp; loyalty</strong>{" "}
                permission.
              </p>
            )}
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">Rewards catalog</h2>
                <p className="text-xs text-muted-foreground">
                  Items customers can redeem using their loyalty points.
                </p>
              </div>
              {canManageRewards && (
                <button
                  type="button"
                  onClick={() => setRewardModal("new")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:bg-(--primary-hover)"
                >
                  <Plus className="h-3.5 w-3.5" /> New Reward
                </button>
              )}
            </div>
            {rewardsError && <ErrorBanner message={rewardsError} />}
            {rewardsLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : rewards.length === 0 ? (
              <EmptyState
                icon="🎁"
                title="No rewards yet"
                sub="Rewards added for this store will appear here."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {rewards.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-2xl border border-border bg-card p-4 transition-opacity ${
                      r.is_active ? "" : "opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="grid h-11 w-11 place-items-center rounded-xl bg-muted text-xl">
                          {r.emoji || <Gift className="h-5 w-5 text-primary" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{r.name}</p>
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {r.description}
                          </p>
                          {r.linked_menu_item_name && (
                            <p className="mt-0.5 text-xs font-medium text-primary">
                              Linked: {r.linked_menu_item_name}
                            </p>
                          )}
                        </div>
                      </div>
                      {canManageRewards && (
                        <div className="flex shrink-0 gap-1">
                          <IconBtn onClick={() => setRewardModal(r)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </IconBtn>
                          <IconBtn onClick={() => deleteReward(r.id)} danger>
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconBtn>
                        </div>
                      )}
                    </div>
                    <div className="mt-3.5 flex items-center justify-between">
                      <div className="flex gap-2.5">
                        <Chip label="Cost" value={`${r.points_cost} pts`} />
                        <Chip
                          label="Stock"
                          value={r.stock === -1 ? "Unlimited" : `${r.stock} left`}
                        />
                      </div>
                      {canManageRewards ? (
                        <Toggle active={r.is_active} onToggle={() => toggleReward(r)} />
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            r.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {r.is_active ? "Active" : "Paused"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Tab 4: Missions ── */}
      {tab === "missions" && (
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">Missions</h2>
              <p className="text-xs text-muted-foreground">
                Challenges customers can complete for bonus loyalty points.
              </p>
            </div>
            {canManageRewards && (
              <button
                type="button"
                onClick={() => setMissionModal("new")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:bg-(--primary-hover)"
              >
                <Plus className="h-3.5 w-3.5" /> New Mission
              </button>
            )}
          </div>
          {missionsError && <ErrorBanner message={missionsError} />}
          {missionsLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : missions.length === 0 ? (
            <EmptyState
              icon="🎯"
              title="No missions yet"
              sub="Missions created for this store will appear here."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {missions.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl border border-border bg-card p-4 transition-opacity ${
                    m.is_active ? "" : "opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                          {getMissionTypeLabel(m.mission_type)}
                        </span>
                        <p className="truncate font-semibold text-foreground">{m.title}</p>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
                      {m.linked_menu_item_name && (
                        <p className="mt-0.5 text-xs font-medium text-primary">
                          Linked: {m.linked_menu_item_name}
                        </p>
                      )}
                    </div>
                    {canManageRewards && (
                      <div className="flex shrink-0 gap-1">
                        <IconBtn onClick={() => setMissionModal(m)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </IconBtn>
                        <IconBtn onClick={() => deleteMission(m.id)} danger>
                          <Trash2 className="h-3.5 w-3.5" />
                        </IconBtn>
                      </div>
                    )}
                  </div>
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <Chip
                        label="Target"
                        value={formatMissionTarget({ ...m, currency_symbol: currencySymbol })}
                      />
                      <Chip label="Reward" value={`${m.reward_points} pts`} />
                    </div>
                    {canManageRewards ? (
                      <Toggle active={m.is_active} onToggle={() => toggleMission(m)} />
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          m.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {m.is_active ? "Active" : "Paused"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Tab 5: Store-Wide Point Transactions ── */}
      {tab === "transactions" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">Point Transactions</h2>
              <p className="text-xs text-muted-foreground">
                Latest points earned, redeemed, or adjusted across this store.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadTransactions()}
              disabled={transactionsLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${transactionsLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
          {transactionsError && <ErrorBanner message={transactionsError} />}
          {transactionsLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : transactions.length === 0 ? (
            <EmptyState
              icon="📝"
              title="No transactions yet"
              sub="Transactions appear here once customers earn or spend points."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="p-2.5 font-semibold">Date</th>
                    <th className="p-2.5 font-semibold">Customer</th>
                    <th className="p-2.5 font-semibold">Type</th>
                    <th className="p-2.5 font-semibold">Points</th>
                    <th className="p-2.5 font-semibold">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-muted/40">
                      <td className="p-2.5 text-xs text-muted-foreground">
                        {new Date(tx.created_at).toLocaleString()}
                      </td>
                      <td className="p-2.5 font-medium text-foreground">{tx.customer_name}</td>
                      <td className="p-2.5 text-xs capitalize text-muted-foreground">
                        {tx.transaction_type.toLowerCase().replace(/_/g, " ")}
                      </td>
                      <td
                        className={`numeric p-2.5 font-bold ${
                          tx.points >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {tx.points > 0 ? "+" : ""}
                        {tx.points}
                      </td>
                      <td className="numeric p-2.5 text-muted-foreground">{tx.balance_after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modals for managers / admins with rewards.manage */}
      {canManageRewards && missionModal !== null && (
        <MissionModal
          initial={missionModal === "new" ? null : missionModal}
          menuItems={menuItems}
          saving={missionSaving}
          onSave={saveMission}
          onClose={() => setMissionModal(null)}
        />
      )}
      {canManageRewards && rewardModal !== null && (
        <RewardModal
          initial={rewardModal === "new" ? null : rewardModal}
          menuItems={menuItems}
          saving={rewardSaving}
          onSave={saveReward}
          onClose={() => setRewardModal(null)}
        />
      )}
      {canManageRewards && punchCardModal !== null && (
        <PunchCardModal
          initial={punchCardModal === "new" ? null : punchCardModal}
          saving={punchCardSaving}
          onSave={savePunchCard}
          onClose={() => setPunchCardModal(null)}
        />
      )}
    </div>
  );
}
