import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/shared/lib/store";
import {
  useCustomerMissions,
  useCustomerPunchCards,
  useCustomerProfile,
  useCustomerTransactions,
  useCustomerWallet,
  useJoinedMerchants,
  useMerchant,
} from "@/features/customer-management/hooks/useCustomerData";
import { type CustomerPunchCard } from "@/shared/types/api.types";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";

import { TodaySpecialPopup } from "@/features/merchant-management/components/TodaySpecialPopup";
import { FullBackgroundPunchCard } from "@/features/punch-cards/components/FullBackgroundPunchCard";
import { PunchCardProofModal } from "@/features/punch-cards/components/PunchCardProofModal";
import { CustomerLoyaltySummary } from "../components/CustomerLoyaltySummary";
import { LoyaltyMissionProgress } from "../components/LoyaltyMissionProgress";
import { type WalletView } from "../components/CustomerLoyaltyPresentation";

const DEFAULT_WALLET: WalletView = {
  points_balance: 0,
  streak_days: 0,
  order_count: 0,
  tier_level: "bronze",
  full_name: "Customer",
};

export function CustomerLoyaltyPage() {
  const { selectedMerchantId, setSelectedMerchant } = useStore();
  const [proofCard, setProofCard] = useState<CustomerPunchCard | null>(null);

  const joinedQuery = useJoinedMerchants();
  const profileQuery = useCustomerProfile();
  const merchantQuery = useMerchant(selectedMerchantId);
  const walletQuery = useCustomerWallet(selectedMerchantId);
  const missionsQuery = useCustomerMissions(selectedMerchantId);
  const transactionsQuery = useCustomerTransactions(selectedMerchantId);
  const punchCardsQuery = useCustomerPunchCards(selectedMerchantId);

  // Auto-select a café the customer has joined. Never fall back to an
  // arbitrary café (the alphabetically-first one used to be picked for every
  // new customer regardless of where they are) — new customers find cafés
  // near them through Discover.
  useEffect(() => {
    if (selectedMerchantId) return;
    const first = joinedQuery.data?.[0];
    if (first) setSelectedMerchant(String(first.merchant_id));
  }, [selectedMerchantId, joinedQuery.data, setSelectedMerchant]);

  useEffect(() => {
    if (selectedMerchantId && walletQuery.isError) {
      setSelectedMerchant(null);
    }
  }, [selectedMerchantId, walletQuery.isError, setSelectedMerchant]);

  // Resolve the merchant's slug whenever the selected merchant changes,
  // so we can pass it to TodaySpecialPopup (which is slug-keyed).
  const merchantSlug = merchantQuery.data?.slug ?? null;

  const wallet = walletQuery.data ?? null;
  const walletView = useMemo<WalletView>(
    () =>
      selectedMerchantId
        ? {
            points_balance: wallet?.points_balance ?? 0,
            streak_days: wallet?.streak_days ?? 0,
            order_count: wallet?.order_count ?? 0,
            tier_level: wallet?.tier_level ?? "bronze",
            full_name: profileQuery.data?.full_name ?? "Customer",
          }
        : DEFAULT_WALLET,
    [selectedMerchantId, wallet, profileQuery.data?.full_name],
  );

  const walletLoading = Boolean(selectedMerchantId) && walletQuery.isLoading;
  const missions = missionsQuery.data ?? [];
  const missionsLoading = Boolean(selectedMerchantId) && missionsQuery.isLoading;
  const transactions = transactionsQuery.data ?? [];
  const transactionsLoading = Boolean(selectedMerchantId) && transactionsQuery.isLoading;
  const punchCards = punchCardsQuery.data ?? {
    active: [] as CustomerPunchCard[],
    completed: [] as CustomerPunchCard[],
  };
  const punchLoading = Boolean(selectedMerchantId) && punchCardsQuery.isLoading;
  const punchError = punchCardsQuery.error ? "Couldn't load punch cards." : null;

  function handleUseFreeReward(id: string) {
    const card = [...punchCards.completed, ...punchCards.active].find((c) => c.id === id);
    if (card) setProofCard(card);
  }

  // Derived display values
  const displayPoints = walletView.points_balance;
  const displayStreak = walletView.streak_days;
  const displayName = walletView.full_name;
  const displayTier =
    walletView.tier_level.charAt(0).toUpperCase() + walletView.tier_level.slice(1);

  return (
    <MobileShell>
      <TopBar />

      {/* Loyalty card */}
      <CustomerLoyaltySummary
        displayTier={displayTier}
        walletLoading={walletLoading}
        displayPoints={displayPoints}
        displayStreak={displayStreak}
        walletView={walletView}
        displayName={displayName}
      />

      {/* Punch cards */}
      <section className="mt-6 px-5 space-y-4">
        {punchError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {punchError}
          </div>
        )}

        {punchLoading && punchCards.active.length === 0 && punchCards.completed.length === 0 ? (
          <div className="glass-strong rounded-3xl p-5 text-center">
            <p className="text-xs text-muted-foreground animate-pulse">Loading punch cards...</p>
          </div>
        ) : [...punchCards.completed, ...punchCards.active].length === 0 ? (
          <div className="glass-strong rounded-3xl p-5 text-center">
            <p className="text-xs text-muted-foreground">
              No active punch cards for this merchant.
            </p>
          </div>
        ) : (
          [...punchCards.completed, ...punchCards.active].map((card) => (
            <FullBackgroundPunchCard key={card.id} card={card} onRedeem={handleUseFreeReward} />
          ))
        )}
      </section>

      {/* Missions */}
      <LoyaltyMissionProgress missionsLoading={missionsLoading} missions={missions} />

      {/* Tier progress */}
      <section className="mt-4 px-5 pb-8">
        <div className="glass rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Progress to Platinum</p>
            <p className="text-xs text-muted-foreground">{displayPoints}/5000 pts</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-mist">
            <div
              className="h-full rounded-full gradient-ember transition-all"
              style={{ width: `${Math.min((displayPoints / 5000) * 100, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {5000 - displayPoints > 0
              ? `${5000 - displayPoints} pts to unlock Platinum perks at this store.`
              : "You reached Platinum at this store! 🎉"}
          </p>
        </div>
      </section>

      {/* Point Transactions */}
      <section className="mt-4 px-5 pb-8">
        <h3 className="font-display mb-3 px-2 text-xl text-foreground">Recent Transactions</h3>
        {transactionsLoading ? (
          <div className="glass rounded-3xl p-6 text-center">
            <p className="text-xs text-muted-foreground animate-pulse">Loading...</p>
          </div>
        ) : transactions.length === 0 ? (
          <div className="glass rounded-3xl p-6 text-center">
            <p className="text-xs text-muted-foreground">No recent transactions at this store.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.slice(0, 5).map((tx) => (
              <div key={tx.id} className="glass rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground capitalize">
                    {tx.transaction_type.toLowerCase().replace("_", " ")}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(tx.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-sm font-bold ${tx.points >= 0 ? "text-emerald-600" : "text-rose-600"}`}
                  >
                    {tx.points > 0 ? "+" : ""}
                    {tx.points} pts
                  </p>
                  <p className="text-[10px] text-muted-foreground">Balance: {tx.balance_after}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Special popup — shown once per merchant per session */}
      {merchantSlug && (
        <TodaySpecialPopup
          slug={merchantSlug}
          onOrderItem={() => {
            // No dedicated order page rendered on this view yet —
            // scroll to top for now. Swap for navigation to /m/$slug
            // or /customer/order if you want a real "go order" action.
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
      {proofCard && (
        <PunchCardProofModal
          card={proofCard}
          onClose={() => setProofCard(null)}
          onRedeemed={() => {
            setProofCard(null);
            void punchCardsQuery.refetch();
          }}
        />
      )}
    </MobileShell>
  );
}
