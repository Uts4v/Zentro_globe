// src/features/loyalty-engine/pages/MerchantLoyaltyPage.tsx

import { useState, useEffect } from "react";
import { loyaltyApi } from "@/features/loyalty-engine/api/rewards";
import { missionApi } from "@/features/missions/api/missions";
import { menuApi } from "@/features/catalog/api/menu";
import { punchCardApi } from "@/features/punch-cards/api/punch-cards";
import { transactionApi } from "@/features/transactions/api/transactions";
import {
  type Reward,
  type Mission,
  type MerchantPunchCard,
  type PointTransaction,
  type MenuItem,
} from "@/shared/types/api.types";


import { MissionModal } from "@/features/missions/components/MissionModal";
import { RewardModal } from "@/features/rewards/components/RewardModal";
import { PunchCardModal } from "@/features/punch-cards/components/PunchCardModal";


import { MerchantMissionsPanel } from "../components/MerchantMissionsPanel";
import { MerchantRewardsPanel } from "../components/MerchantRewardsPanel";
import { PunchCardTemplatesPanel } from "../components/PunchCardTemplatesPanel";
import { LoyaltyPointsHistory } from "../components/LoyaltyPointsHistory";

export function MerchantLoyaltyPage() {
  const [tab, setTab] = useState<"missions" | "rewards" | "punch_cards" | "transactions">(
    "missions",
  );

  // ── Missions ───────────────────────────────────────────────────────────────
  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(true);
  const [missionsError, setMissionsError] = useState("");
  const [missionModal, setMissionModal] = useState<"new" | Mission | null>(null);
  const [missionSaving, setMissionSaving] = useState(false);

  // ── Rewards ────────────────────────────────────────────────────────────────
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [rewardsLoading, setRewardsLoading] = useState(true);
  const [rewardsError, setRewardsError] = useState("");
  const [rewardModal, setRewardModal] = useState<"new" | Reward | null>(null);
  const [rewardSaving, setRewardSaving] = useState(false);

  // ── Punch Cards ────────────────────────────────────────────────────────────
  const [punchCards, setPunchCards] = useState<MerchantPunchCard[]>([]);
  const [punchCardsLoading, setPunchCardsLoading] = useState(true);
  const [punchCardsError, setPunchCardsError] = useState("");
  const [punchCardModal, setPunchCardModal] = useState<"new" | MerchantPunchCard | null>(null);
  const [punchCardSaving, setPunchCardSaving] = useState(false);

  // ── Transactions ───────────────────────────────────────────────────────────
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState("");

  // ── Menu Items (for linking) ─────────────────────────────────────────────
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  useEffect(() => {
    missionApi
      .merchantMissions()
      .then(setMissions)
      .catch((e: any) => setMissionsError(e.message))
      .finally(() => setMissionsLoading(false));
  }, []);

  useEffect(() => {
    loyaltyApi
      .getRewards()
      .then(setRewards)
      .catch((e: any) => setRewardsError(e.message))
      .finally(() => setRewardsLoading(false));
  }, []);

  useEffect(() => {
    punchCardApi
      .merchantList()
      .then(setPunchCards)
      .catch((e: any) => setPunchCardsError(e.message))
      .finally(() => setPunchCardsLoading(false));
  }, []);

  useEffect(() => {
    menuApi
      .myItems()
      .then(setMenuItems)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === "transactions") {
      setTransactionsLoading(true);
      transactionApi
        .merchantList()
        .then(setTransactions)
        .catch((e: any) => setTransactionsError(e.message))
        .finally(() => setTransactionsLoading(false));
    }
  }, [tab]);

  // ── Mission CRUD ───────────────────────────────────────────────────────────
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
    } catch (e: any) {
      setMissionsError(e.message);
    } finally {
      setMissionSaving(false);
    }
  }

  async function deleteMission(id: string) {
    try {
      await missionApi.delete(id);
      setMissions((ms) => ms.filter((m) => m.id !== id));
    } catch (e: any) {
      setMissionsError(e.message);
    }
  }

  async function toggleMission(m: Mission) {
    try {
      const updated = await missionApi.update(m.id, { is_active: !m.is_active });
      setMissions((ms) => ms.map((x) => (x.id === m.id ? updated : x)));
    } catch (e: any) {
      setMissionsError(e.message);
    }
  }

  // ── Reward CRUD ────────────────────────────────────────────────────────────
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
    } catch (e: any) {
      setRewardsError(e.message);
    } finally {
      setRewardSaving(false);
    }
  }

  async function deleteReward(id: string) {
    try {
      await loyaltyApi.deleteReward(id);
      setRewards((rs) => rs.filter((r) => r.id !== id));
    } catch (e: any) {
      setRewardsError(e.message);
    }
  }

  async function toggleReward(r: Reward) {
    try {
      const updated = await loyaltyApi.updateReward(r.id, { is_active: !r.is_active });
      setRewards((rs) => rs.map((x) => (x.id === r.id ? updated : x)));
    } catch (e: any) {
      setRewardsError(e.message);
    }
  }

  // ── Punch Card CRUD ────────────────────────────────────────────────────────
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
    } catch (e: any) {
      setPunchCardsError(e.message);
    } finally {
      setPunchCardSaving(false);
    }
  }

  async function togglePunchCard(pc: MerchantPunchCard) {
    try {
      const updated = await punchCardApi.merchantUpdate(pc.id, { is_active: !pc.is_active });
      setPunchCards((pcs) => pcs.map((x) => (x.id === pc.id ? updated : x)));
    } catch (e: any) {
      setPunchCardsError(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Engine</p>
        <h1 className="font-display mt-1 text-5xl text-foreground">Loyalty</h1>
      </div>

      {/* Tabs — redeem removed, punch_cards kept */}
      <div className="flex gap-1 rounded-2xl bg-mist p-1 overflow-x-auto">
        {(["missions", "rewards", "punch_cards", "transactions"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 min-w-24 rounded-xl py-2 text-xs font-medium capitalize transition-colors ${
              tab === t
                ? "bg-white text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "punch_cards" ? "Punch Cards" : t.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* ── Missions ── */}
      {tab === "missions" && (
        <MerchantMissionsPanel
          setMissionModal={setMissionModal}
          missionsError={missionsError}
          missionsLoading={missionsLoading}
          missions={missions}
          deleteMission={deleteMission}
          toggleMission={toggleMission}
        />
      )}

      {/* ── Rewards ── */}
      {tab === "rewards" && (
        <MerchantRewardsPanel
          setRewardModal={setRewardModal}
          rewardsError={rewardsError}
          rewardsLoading={rewardsLoading}
          rewards={rewards}
          deleteReward={deleteReward}
          toggleReward={toggleReward}
        />
      )}

      {/* ── Punch Cards — manage cards + confirm proof code in one tab ── */}
      {tab === "punch_cards" && (
        <PunchCardTemplatesPanel
          setPunchCardModal={setPunchCardModal}
          punchCardsError={punchCardsError}
          punchCardsLoading={punchCardsLoading}
          punchCards={punchCards}
          togglePunchCard={togglePunchCard}
        />
      )}

      {/* ── Transactions ── */}
      {tab === "transactions" && (
        <LoyaltyPointsHistory transactionsError={transactionsError} transactionsLoading={transactionsLoading} transactions={transactions} />
      )}

      {/* ── Modals ── */}
      {missionModal !== null && (
        <MissionModal
          initial={missionModal === "new" ? null : missionModal}
          menuItems={menuItems}
          saving={missionSaving}
          onSave={saveMission}
          onClose={() => setMissionModal(null)}
        />
      )}
      {rewardModal !== null && (
        <RewardModal
          initial={rewardModal === "new" ? null : rewardModal}
          menuItems={menuItems}
          saving={rewardSaving}
          onSave={saveReward}
          onClose={() => setRewardModal(null)}
        />
      )}
      {punchCardModal !== null && (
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
