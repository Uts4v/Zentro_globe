import { Link, useNavigate } from "@tanstack/react-router";
import { useStore } from "@/shared/lib/store";
import { appRoutes } from "@/shared/lib/routes";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { customerApi } from "@/features/customer-management/api/customer";
import { specialApi } from "@/features/catalog/api/specials";
import { punchCardApi } from "@/features/punch-cards/api/punch-cards";
import { missionApi } from "@/features/missions/api/missions";
import { membershipCardApi } from "@/features/cards/api/cards";
import { rewardApi } from "@/features/rewards/api/rewards";
import {
  type TodaySpecial,
  type CustomerPunchCard,
  type MissionView,
  type MembershipCardDesign,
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
import { PublicLandingScreen } from "@/features/dashboard/components/PublicLandingScreen";
import { useAuth } from "@/shared/lib/auth";
import { TableQRScanner } from "../components/CustomerQrDialogs";
import { CafeMembershipSummary } from "../components/CafeMembershipSummary";
import { ActiveTableBanner } from "../components/ActiveTableBanner";
import { WalletTransferDialog } from "../components/WalletTransferDialog";
import { HomeSpecialOffers } from "../components/HomeSpecialOffers";
import { HomeMissions } from "../components/HomeMissions";
import { HomeRewards } from "../components/HomeRewards";
import { CafeSelectorSheet } from "../components/CafeSelectorSheet";

export function HomePage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user?.role === "merchant") {
      void navigate({ to: appRoutes.merchant, replace: true });
    }
  }, [loading, user?.role, navigate]);

  if (loading || user?.role === "merchant") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <PublicLandingScreen />;
  }

  return <CustomerDashboard />;
}

function storeList(response: MerchantProfile[] | { results?: MerchantProfile[] }) {
  return Array.isArray(response) ? response : (response.results ?? []);
}

function CustomerDashboard() {
  const { add, selectedMerchantId, setSelectedMerchant, activeTable, clearTable } = useStore();
  const navigate = useNavigate();

  // Data states
  const [merchantName, setMerchantName] = useState("");
  const [merchantSlug, setMerchantSlug] = useState<string | null>(null);
  const [merchantLogo, setMerchantLogo] = useState<string | null>(null);
  const [merchantCategory, setMerchantCategory] = useState<string | null>(null);
  const [merchantLocation, setMerchantLocation] = useState<string | null>(null);
  const [merchantThemeColor, setMerchantThemeColor] = useState("");
  const [merchantBusinessType, setMerchantBusinessType] = useState<string | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState("Rs");
  const [cardDesign, setCardDesign] = useState<MembershipCardDesign | null>(null);
  const [points, setPoints] = useState(0);
  const [streak, setStreak] = useState(0);
  const [ordersCount, setOrdersCount] = useState(0);
  const [tier, setTier] = useState("bronze");

  const [freeRewards, setFreeRewards] = useState(0);
  const [loading, setLoading] = useState(true);
  const [todaySpecials, setTodaySpecials] = useState<TodaySpecial[]>([]);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferMode, setTransferMode] = useState<"send" | "receive">("send");
  const [punchCards, setPunchCards] = useState<{
    active: CustomerPunchCard[];
    completed: CustomerPunchCard[];
  }>({ active: [], completed: [] });
  const [punchRedeeming, setPunchRedeeming] = useState<string | null>(null);
  const [proofCard, setProofCard] = useState<CustomerPunchCard | null>(null);
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [missions, setMissions] = useState<MissionView[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);
  const [redemption, setRedemption] = useState<RewardRedemptionDetails | null>(null);
  const [showTableScanner, setShowTableScanner] = useState(false);
  const [showStoreSwitcher, setShowStoreSwitcher] = useState(false);
  const [allStores, setAllStores] = useState<MerchantProfile[]>([]);

  // Resolve merchant theme preset
  const themePreset: MerchantThemePreset | null = useMemo(
    () => resolveMerchantPreset(merchantBusinessType),
    [merchantBusinessType],
  );

  // Auto-resolve selected merchant if none selected
  useEffect(() => {
    if (!selectedMerchantId) {
      let cancelled = false;
      customerApi
        .joinedMerchants()
        .then((joinedList) => {
          if (cancelled) return;
          if (joinedList && joinedList.length > 0) {
            setSelectedMerchant(String(joinedList[0].merchant_id));
          } else {
            merchantApi
              .list()
              .then((merchants) => {
                if (cancelled) return;
                const list = storeList(merchants);
                if (list.length > 0) {
                  setSelectedMerchant(String(list[list.length - 1].id));
                }
              })
              .catch(() => {});
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [selectedMerchantId, setSelectedMerchant]);

  // Load stores when switcher opens
  useEffect(() => {
    if (showStoreSwitcher) {
      merchantApi
        .list()
        .then((data) => setAllStores(storeList(data)))
        .catch(() => {});
    }
  }, [showStoreSwitcher]);

  // Load merchant data
  useEffect(() => {
    if (!selectedMerchantId) {
      setLoading(false);
      setJoined(false);
      setMissions([]);
      setMerchantName("");
      setMerchantSlug(null);
      return;
    }
    setLoading(true);
    setJoined(false);
    setMissions([]);

    setCardDesign(null);
    let cancelled = false;
    const merchantRequest = merchantApi.get(selectedMerchantId);

    Promise.all([
      merchantRequest
        .then((m) => {
          if (cancelled) return;
          setMerchantName(m.business_name);
          setMerchantSlug(m.slug ?? null);
          setMerchantLogo(m.logo_url ?? null);
          setMerchantThemeColor(m.store_theme_color || "");
          setMerchantCategory(m.business_type ?? null);
          setMerchantLocation(m.address ?? null);
          setMerchantBusinessType(m.business_type ?? null);
          setCurrencySymbol(m.currency_symbol || "Rs");
        })
        .catch(() => {
          if (!cancelled) setSelectedMerchant(null);
        }),
      customerApi
        .getWallet(selectedMerchantId)
        .then((w) => {
          if (cancelled) return;
          setPoints(w?.points_balance ?? 0);
          setStreak(w?.streak_days ?? 0);
          setOrdersCount(w?.order_count ?? 0);
          setTier(w?.tier_level ?? "bronze");
          setJoined(true);
        })
        .catch(() => {
          if (!cancelled) setJoined(false);
        }),
      punchCardApi
        .customerList(selectedMerchantId)
        .then((data) => {
          if (cancelled) return;
          setPunchCards(data);
          setFreeRewards(data.completed.length);
        })
        .catch(() => {
          if (!cancelled) {
            setPunchCards({ active: [], completed: [] });
            setFreeRewards(0);
          }
        }),
      missionApi
        .myMissions(selectedMerchantId)
        .then((m) => {
          if (!cancelled) setMissions(m);
        })
        .catch(() => {}),
      rewardApi
        .list(selectedMerchantId)
        .then((r) => {
          if (!cancelled) setRewards(r.filter((item) => item.is_active));
        })
        .catch(() => {
          if (!cancelled) setRewards([]);
        }),
      Promise.all([merchantRequest, membershipCardApi.list()])
        .then(([merchant, cards]) => {
          if (cancelled) return;
          const card = cards.find((c) => c.merchant.slug === merchant.slug);
          if (card) {
            setCardDesign(card.card_design ?? null);
            setTier(card.wallet?.tier ?? "bronze");
          }
        })
        .catch(() => {}),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedMerchantId, setSelectedMerchant]);

  // Load today's specials
  useEffect(() => {
    if (!merchantSlug) {
      setTodaySpecials([]);
      return;
    }
    specialApi
      .forSlug(merchantSlug)
      .then((list) => setTodaySpecials(list.filter((s) => s.is_active)))
      .catch(() => setTodaySpecials([]));
  }, [merchantSlug]);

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
      const res = await rewardApi.redeem(reward.id);
      setRedemption({
        code: res.code,
        expiresAt: res.expires_at,
        rewardName: reward.name,
        rewardEmoji: reward.emoji,
        pointsSpent: res.points_spent,
      });
      if (selectedMerchantId) {
        customerApi
          .getWallet(selectedMerchantId)
          .then((w) => {
            if (w) setPoints(w.points_balance);
          })
          .catch(() => {});
      }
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
    setJoining(true);
    try {
      const { wallet: w } = await customerApi.joinMerchant(merchantSlug);
      setJoined(true);
      setPoints(w?.points_balance ?? 0);
      setStreak(w?.streak_days ?? 0);
    } catch {
      // Leave the existing membership state unchanged so joining can be retried.
    } finally {
      setJoining(false);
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
            to="/stores" search={{ view: "list", q: undefined, category: undefined, merchant: undefined }}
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
            setPoints={setPoints}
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
            if (selectedMerchantId) {
              punchCardApi
                .customerList(selectedMerchantId)
                .then((data) => setPunchCards(data))
                .catch(() => {});
            }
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
