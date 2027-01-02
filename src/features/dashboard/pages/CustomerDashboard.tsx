import { Link, useNavigate } from "@tanstack/react-router";
import { useStore } from "@/shared/lib/store";
import {
  useCustomerMissions,
  useCustomerPunchCards,
  useCustomerRewards,
  useCustomerWallet,
  useJoinedMerchants,
  useJoinMerchant,
  useMembershipCards,
  useMerchant,
  useMerchantList,
  useMerchantSpecials,
  useRedeemReward,
} from "@/features/customer-management/hooks/useCustomerData";
import {
  type TodaySpecial,
  type CustomerPunchCard,
  type Reward,
  type MerchantProfile,
} from "@/shared/types/api.types";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";
import { Loader2, ArrowRight, Store, ChevronDown } from "lucide-react";

import { Suspense, useState, useEffect, useMemo } from "react";
import { TodaySpecialPopup } from "@/features/merchant-management/components/TodaySpecialPopup";

import { PremiumPunchCard } from "@/features/punch-cards/components/PremiumPunchCard";
import { PunchCardProofModal } from "@/features/punch-cards/components/PunchCardProofModal";
import {
  RewardRedemptionModal,
  type RewardRedemptionDetails,
} from "@/features/rewards/components/RewardRedemptionModal";
import {
  resolveMerchantPreset,
  type MerchantThemePreset,
} from "@/shared/lib/merchant-theme-presets";
import { toast } from "sonner";

import { QuickActions } from "@/features/dashboard/components/QuickActions";
import { TableQRScanner } from "../components/CustomerQrDialogs";
import { CafeMembershipSummary } from "../components/CafeMembershipSummary";
import { ActiveTableBanner } from "../components/ActiveTableBanner";
import { WalletTransferDialog } from "../components/WalletTransferDialog";
import { HomeSpecialOffers } from "../components/HomeSpecialOffers";
import { HomeMissions } from "../components/HomeMissions";
import { HomeRewards } from "../components/HomeRewards";
import { CafeSelectorSheet } from "../components/CafeSelectorSheet";

function storeList(response: MerchantProfile[] | { results?: MerchantProfile[] }) {
  return Array.isArray(response) ? response : (response.results ?? []);
}

export function CustomerDashboard() {
  const { add, selectedMerchantId, setSelectedMerchant, activeTable, clearTable } = useStore();
  const navigate = useNavigate();

  const [showTransfer, setShowTransfer] = useState(false);
  const [transferMode, setTransferMode] = useState<"send" | "receive">("send");
  const [proofCard, setProofCard] = useState<CustomerPunchCard | null>(null);
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);
  const [redemption, setRedemption] = useState<RewardRedemptionDetails | null>(null);
  const [showTableScanner, setShowTableScanner] = useState(false);
  const [showStoreSwitcher, setShowStoreSwitcher] = useState(false);

  const joinedQuery = useJoinedMerchants();
  const storesQuery = useMerchantList(!selectedMerchantId || showStoreSwitcher);
  const merchantQuery = useMerchant(selectedMerchantId);
  const merchant = merchantQuery.data ?? null;
  const walletQuery = useCustomerWallet(selectedMerchantId);
  const punchCardsQuery = useCustomerPunchCards(selectedMerchantId);
  const missionsQuery = useCustomerMissions(selectedMerchantId);
  const rewardsQuery = useCustomerRewards(selectedMerchantId);
  const cardsQuery = useMembershipCards(Boolean(selectedMerchantId));
  const specialsQuery = useMerchantSpecials(merchant?.slug ?? null);
  const joinMutation = useJoinMerchant();
  const redeemMutation = useRedeemReward(selectedMerchantId);

  const wallet = walletQuery.data ?? null;
  const merchantName = merchant?.business_name ?? "";
  const merchantSlug = merchant?.slug ?? null;
  const merchantLogo = merchant?.logo_url ?? null;
  const merchantCategory = merchant?.business_type ?? null;
  const merchantLocation = merchant?.address ?? null;
  const merchantThemeColor = merchant?.store_theme_color || "";
  const merchantBusinessType = merchant?.business_type ?? null;
  const currencySymbol = merchant?.currency_symbol || "Rs";
  const selectedCard = useMemo(
    () => cardsQuery.data?.find((card) => card.merchant.slug === merchant?.slug) ?? null,
    [cardsQuery.data, merchant?.slug],
  );
  const cardDesign = selectedCard?.card_design ?? null;
  const points = wallet?.points_balance ?? 0;
  const streak = wallet?.streak_days ?? 0;
  const ordersCount = wallet?.order_count ?? 0;
  const tier = selectedCard?.wallet?.tier ?? wallet?.tier_level ?? "bronze";
  const punchCards = punchCardsQuery.data ?? { active: [], completed: [] };
  const freeRewards = punchCards.completed.length;
  const missions = missionsQuery.data ?? [];
  const rewards = useMemo(
    () => (rewardsQuery.data ?? []).filter((item) => item.is_active),
    [rewardsQuery.data],
  );
  const todaySpecials = useMemo(
    () => (specialsQuery.data ?? []).filter((special) => special.is_active),
    [specialsQuery.data],
  );
  const allStores = useMemo(() => storeList(storesQuery.data ?? []), [storesQuery.data]);
  const resolvedStoreLoading =
    !selectedMerchantId && (joinedQuery.isLoading || storesQuery.isLoading);
  const loading =
    resolvedStoreLoading ||
    (Boolean(selectedMerchantId) && (merchantQuery.isLoading || walletQuery.isLoading));
  const joined = Boolean(wallet);
  const joining = joinMutation.isPending;
  const punchRedeeming: string | null = null;

  // Resolve merchant theme preset
  const themePreset: MerchantThemePreset | null = useMemo(
    () => resolveMerchantPreset(merchantBusinessType),
    [merchantBusinessType],
  );

  // Auto-resolve selected merchant if none selected
  useEffect(() => {
    if (selectedMerchantId || !joinedQuery.isFetched) return;
    const joinedList = joinedQuery.data ?? [];
    if (joinedList[0]) {
      setSelectedMerchant(String(joinedList[0].merchant_id));
      return;
    }
    const list = storeList(storesQuery.data ?? []);
    const latest = list[list.length - 1];
    if (latest) setSelectedMerchant(String(latest.id));
  }, [
    selectedMerchantId,
    joinedQuery.isFetched,
    joinedQuery.data,
    storesQuery.data,
    setSelectedMerchant,
  ]);

  useEffect(() => {
    if (selectedMerchantId && merchantQuery.isError) {
      setSelectedMerchant(null);
    }
  }, [selectedMerchantId, merchantQuery.isError, setSelectedMerchant]);

  // Progress to next tier
  const progressPercent = useMemo(() => {
    const tierThresholds: Record<string, number> = {
      bronze: 500,
      silver: 1500,
      gold: 3000,
      platinum: 5000,
    };
    const current = points;
    const nextTier =
      tier === "bronze"
        ? "silver"
        : tier === "silver"
          ? "gold"
          : tier === "gold"
            ? "platinum"
            : "platinum";
    const target = tierThresholds[nextTier] ?? 5000;
    return (current / target) * 100;
  }, [points, tier]);

  // Handlers
  function handleRedeemPunch(cardId: string) {
    const card =
      punchCards.active.find((c) => c.id === cardId) ||
      punchCards.completed.find((c) => c.id === cardId);
    if (card) setProofCard(card);
  }

  async function handleRedeemReward(reward: Reward) {
    if (points < reward.points_cost) {
      toast.error(`You need ${reward.points_cost - points} more points to redeem ${reward.name}`);
      return;
    }
    setRedeemingRewardId(reward.id);
    try {
      const res = await redeemMutation.mutateAsync(reward.id);
      setRedemption({
        code: res.code,
        expiresAt: res.expires_at,
        rewardName: reward.name,
        rewardEmoji: reward.emoji,
        pointsSpent: res.points_spent,
      });
    } catch (error) {
      toast.error((error instanceof Error && error.message) || "Failed to redeem reward");
    } finally {
      setRedeemingRewardId(null);
    }
  }

  function handleSpecialClick(s: TodaySpecial) {
    if (s.linked_menu_item) {
      add(String(s.linked_menu_item));
      toast.success(`${s.linked_menu_item_name ?? "Today's special"} added to cart`);
      navigate({ to: "/menu" });
    } else if (s.linked_reward) {
      navigate({ to: "/rewards" });
    } else {
      navigate({ to: "/menu" });
    }
  }

  async function handleJoin() {
    if (joining) return;
    if (!merchantSlug) {
      navigate({ to: "/map" });
      return;
    }
    try {
      await joinMutation.mutateAsync(merchantSlug);
    } catch {
      // Leave the existing membership state unchanged so joining can be retried.
    }
  }

  const allPunchCards = [...punchCards.completed, ...punchCards.active];

  // Apply merchant theme
  useEffect(() => {
    const root = document.documentElement;
    const color = themePreset?.primary || merchantThemeColor;
    if (color && color.startsWith("#")) {
      root.style.setProperty("--merchant-color", color);
      const alpha = (a: number) => {
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      };
      root.style.setProperty("--merchant-light", alpha(0.1));
      root.style.setProperty("--merchant-mid", alpha(0.2));
    } else {
      root.style.removeProperty("--merchant-color");
      root.style.removeProperty("--merchant-light");
      root.style.removeProperty("--merchant-mid");
    }
    return () => {
      root.style.removeProperty("--merchant-color");
      root.style.removeProperty("--merchant-light");
      root.style.removeProperty("--merchant-mid");
    };
  }, [themePreset, merchantThemeColor]);

  return (
    <MobileShell>
      <TopBar />

      {/* Today's Special popup */}
      {merchantSlug && (
        <TodaySpecialPopup
          slug={merchantSlug}
          currencySymbol={currencySymbol}
          onOrderItem={(menuItemId) => {
            add(menuItemId);
            navigate({ to: "/menu" });
          }}
          onViewReward={() => navigate({ to: "/rewards" })}
        />
      )}

      <div className="relative flex min-w-0 flex-col gap-3 overflow-x-hidden pb-6 pt-1">
        {/* Café Quick Switcher Bar */}
        <section
          aria-label="Café selection"
          className="mx-auto flex w-full max-w-[550px] items-center justify-between gap-2 px-3"
        >
          <button
            type="button"
            onClick={() => setShowStoreSwitcher(true)}
            className="inline-flex min-h-[36px] min-w-0 items-center gap-2 rounded-full border border-border/80 bg-background/90 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md transition-all hover:bg-background active:scale-95"
          >
            <Store className="size-3.5 shrink-0 text-ember" aria-hidden="true" />
            <span className="max-w-[170px] truncate">{merchantName || "Select Café"}</span>
            <ChevronDown
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
          <Link
            to="/stores"
            search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            All cafés <ArrowRight className="h-3 w-3" />
          </Link>
        </section>

        {/* Hero Loyalty Card */}
        <CafeMembershipSummary
          loading={loading}
          merchantSlug={merchantSlug}
          merchantName={merchantName}
          merchantLogo={merchantLogo}
          merchantCategory={merchantCategory}
          merchantLocation={merchantLocation}
          tier={tier}
          points={points}
          streak={streak}
          ordersCount={ordersCount}
          freeRewards={freeRewards}
          progressPercent={progressPercent}
          themePreset={themePreset}
          merchantThemeColor={merchantThemeColor}
          cardDesign={cardDesign}
          joined={joined}
          handleJoin={handleJoin}
          joining={joining}
        />

        {selectedMerchantId && allPunchCards.length > 0 && (
          <section className="px-5">
            <h2 className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
              Punch Cards
            </h2>
            <div className="space-y-3">
              {allPunchCards.map((card) => (
                <PremiumPunchCard
                  key={card.id}
                  card={card}
                  onRedeem={handleRedeemPunch}
                  redeeming={punchRedeeming === card.id}
                />
              ))}
            </div>
          </section>
        )}

        {/* Active Table Dine-In Indicator */}
        {activeTable && <ActiveTableBanner activeTable={activeTable} clearTable={clearTable} />}

        {/* Quick Actions */}
        {joined && (
          <QuickActions
            onScanQR={() => setShowTableScanner(true)}
            onTransfer={() => setShowTransfer((open) => !open)}
            transferOpen={showTransfer}
            availablePoints={points}
          />
        )}

        {/* Transfer expanded panel */}
        {showTransfer && selectedMerchantId && (
          <WalletTransferDialog
            setShowTransfer={setShowTransfer}
            setTransferMode={setTransferMode}
            transferMode={transferMode}
            selectedMerchantId={selectedMerchantId}
          />
        )}

        {/* Today's Special Carousel */}
        {selectedMerchantId && todaySpecials.length > 0 && (
          <HomeSpecialOffers
            todaySpecials={todaySpecials}
            currencySymbol={currencySymbol}
            handleSpecialClick={handleSpecialClick}
          />
        )}

        {/* Real Missions Section (Ultra-Premium Modern Style) */}
        {selectedMerchantId && joined && missions.length > 0 && (
          <HomeMissions missions={missions} />
        )}

        {/* Redeemable rewards */}
        {selectedMerchantId && joined && rewards.length > 0 && (
          <HomeRewards
            rewards={rewards}
            handleRedeemReward={handleRedeemReward}
            redeemingRewardId={redeemingRewardId}
            points={points}
          />
        )}

        {/* No merchant selected — Membership hero handles the empty state */}
      </div>

      {/* Punch card proof modal */}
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

      {/* Reward redemption code */}
      {redemption && (
        <RewardRedemptionModal redemption={redemption} onClose={() => setRedemption(null)} />
      )}

      {/* Table QR scanner */}
      {showTableScanner && (
        <Suspense fallback={null}>
          <TableQRScanner onClose={() => setShowTableScanner(false)} />
        </Suspense>
      )}

      {/* Café Switcher Modal */}
      {showStoreSwitcher && (
        <CafeSelectorSheet
          setShowStoreSwitcher={setShowStoreSwitcher}
          allStores={allStores}
          selectedMerchantId={selectedMerchantId}
          setSelectedMerchant={setSelectedMerchant}
        />
      )}
    </MobileShell>
  );
}
