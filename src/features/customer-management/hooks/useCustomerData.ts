import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/shared/lib/auth";
import { tokenStore } from "@/shared/lib/django-api-base";
import type { CustomerProfile as ApiCustomerProfile } from "@/shared/types/api.types";
import { customerApi } from "../api/customer";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { rewardApi } from "@/features/rewards/api/rewards";
import { missionApi } from "@/features/missions/api/missions";
import { punchCardApi } from "@/features/punch-cards/api/punch-cards";
import { membershipCardApi } from "@/features/cards/api/cards";
import { transactionApi } from "@/features/transactions/api/transactions";
import { orderApi } from "@/features/transactions/api/orders";
import { menuApi } from "@/features/catalog/api/menu";
import { specialApi } from "@/features/catalog/api/specials";
import { offersApi } from "@/features/offers/api/offers";
import { leaderboardApi } from "@/features/loyalty-engine/api/leaderboard";

const MINUTE = 60_000;

function isClient() {
  return typeof window !== "undefined";
}

function hasSession() {
  return isClient() && Boolean(tokenStore.getAccess());
}

export const customerKeys = {
  all: ["customer"] as const,
  profile: () => [...customerKeys.all, "profile"] as const,
  wallet: (merchantId: string) => [...customerKeys.all, "wallet", merchantId] as const,
  wallets: () => [...customerKeys.all, "wallets"] as const,
  joinedMerchants: () => [...customerKeys.all, "joined-merchants"] as const,
  rewards: (merchantId: string) => [...customerKeys.all, "rewards", merchantId] as const,
  missions: (merchantId?: string | null) =>
    [...customerKeys.all, "missions", merchantId ?? "all"] as const,
  punchCards: (merchantId: string) => [...customerKeys.all, "punch-cards", merchantId] as const,
  membershipCards: () => [...customerKeys.all, "membership-cards"] as const,
  transactions: (merchantId: string) => [...customerKeys.all, "transactions", merchantId] as const,
  orders: () => [...customerKeys.all, "orders"] as const,
};

export const merchantKeys = {
  all: ["merchant"] as const,
  detail: (merchantId: string) => [...merchantKeys.all, "detail", merchantId] as const,
  slug: (slug: string) => [...merchantKeys.all, "slug", slug] as const,
  list: () => [...merchantKeys.all, "list"] as const,
};

export const catalogKeys = {
  menu: (merchantId: string) => ["catalog", "menu", merchantId] as const,
  specials: (slug: string) => ["catalog", "specials", slug] as const,
};

export const loyaltyKeys = {
  leaderboard: (merchantId: string, limit: number) =>
    ["loyalty", "leaderboard", merchantId, limit] as const,
};

export const offerKeys = {
  mine: (tab: "available" | "used" | "expired", merchantId?: string | null) =>
    merchantId
      ? (["offers", "mine", tab, merchantId] as const)
      : (["offers", "mine", tab] as const),
  merchantPublic: (merchantId: string) => ["offers", "merchant-public", merchantId] as const,
};

export type LeaderboardEntry = {
  rank: number;
  customer_id: string;
  full_name: string | null;
  loyalty_points: number;
  tier: string;
  streak_days: number;
};

function profileFromAuth(user: ReturnType<typeof useAuth>["user"]): ApiCustomerProfile | null {
  const cp = user?.customer_profile;
  if (!cp) return null;
  return {
    id: String(cp.id),
    full_name: cp.full_name,
    loyalty_points: cp.loyalty_points,
    streak_days: cp.streak_days,
    total_orders: cp.total_orders,
    tier: cp.tier,
    transfer_code: cp.transfer_code,
  };
}

export function useCustomerProfile(enabled = true) {
  const { user } = useAuth();
  const authProfile = profileFromAuth(user);
  return useQuery({
    queryKey: customerKeys.profile(),
    queryFn: customerApi.profile,
    enabled: hasSession() && enabled,
    placeholderData: authProfile ?? undefined,
    staleTime: MINUTE,
  });
}

export function useCustomerWallet(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: customerKeys.wallet(merchantId ?? ""),
    queryFn: () => customerApi.getWallet(merchantId!),
    enabled: hasSession() && Boolean(merchantId) && enabled,
    staleTime: 30_000,
  });
}

export function useJoinedMerchants(enabled = true) {
  return useQuery({
    queryKey: customerKeys.joinedMerchants(),
    queryFn: customerApi.joinedMerchants,
    enabled: hasSession() && enabled,
    staleTime: MINUTE,
  });
}

export function useMerchant(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: merchantKeys.detail(merchantId ?? ""),
    queryFn: () => merchantApi.get(merchantId!),
    enabled: isClient() && Boolean(merchantId) && enabled,
    staleTime: 5 * MINUTE,
  });
}

export function useMerchantBySlug(slug: string | null, enabled = true) {
  return useQuery({
    queryKey: merchantKeys.slug(slug ?? ""),
    queryFn: () => merchantApi.bySlug(slug!),
    enabled: isClient() && Boolean(slug) && enabled,
    staleTime: 5 * MINUTE,
  });
}

export function useMerchantList(enabled = true) {
  return useQuery({
    queryKey: merchantKeys.list(),
    queryFn: merchantApi.list,
    enabled: isClient() && enabled,
    staleTime: MINUTE,
  });
}

export function useCustomerRewards(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: customerKeys.rewards(merchantId ?? ""),
    queryFn: () => rewardApi.list(merchantId!),
    enabled: hasSession() && Boolean(merchantId) && enabled,
    staleTime: MINUTE,
  });
}

export function useCustomerMissions(merchantId?: string | null, enabled = true) {
  return useQuery({
    queryKey: customerKeys.missions(merchantId),
    queryFn: () => missionApi.myMissions(merchantId ?? undefined),
    enabled: hasSession() && enabled,
    staleTime: MINUTE,
  });
}

export function useCustomerPunchCards(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: customerKeys.punchCards(merchantId ?? ""),
    queryFn: () => punchCardApi.customerList(merchantId!),
    enabled: hasSession() && Boolean(merchantId) && enabled,
    staleTime: MINUTE,
  });
}

export function useMembershipCards(enabled = true) {
  return useQuery({
    queryKey: customerKeys.membershipCards(),
    queryFn: membershipCardApi.list,
    enabled: hasSession() && enabled,
    staleTime: MINUTE,
  });
}

export function useCustomerTransactions(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: customerKeys.transactions(merchantId ?? ""),
    queryFn: () => transactionApi.customerList(merchantId!),
    enabled: hasSession() && Boolean(merchantId) && enabled,
    staleTime: MINUTE,
  });
}

export function useCustomerOrders(enabled = true) {
  return useQuery({
    queryKey: customerKeys.orders(),
    queryFn: orderApi.myOrders,
    enabled: hasSession() && enabled,
    staleTime: 30_000,
  });
}

export function useMenuCatalog(merchantId: string | null, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.menu(merchantId ?? ""),
    queryFn: () => menuApi.catalog(merchantId!),
    enabled: isClient() && Boolean(merchantId) && enabled,
    staleTime: 2 * MINUTE,
  });
}

export function useMerchantSpecials(slug: string | null, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.specials(slug ?? ""),
    queryFn: () => specialApi.forSlug(slug!),
    enabled: isClient() && Boolean(slug) && enabled,
    staleTime: 2 * MINUTE,
  });
}

export function useLeaderboardData(merchantId: string | null, limit = 50) {
  return useQuery({
    queryKey: loyaltyKeys.leaderboard(merchantId ?? "", limit),
    queryFn: () => leaderboardApi.get(merchantId!, limit) as Promise<LeaderboardEntry[]>,
    enabled: hasSession() && Boolean(merchantId),
    staleTime: MINUTE,
  });
}

export function useMyOfferClaims(
  tab: "available" | "used" | "expired",
  merchantId?: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: offerKeys.mine(tab, merchantId),
    queryFn: () => offersApi.mine(tab, merchantId ?? undefined),
    enabled: hasSession() && enabled,
    staleTime: MINUTE,
  });
}

export function useJoinMerchant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => customerApi.joinMerchant(slug),
    onSuccess: (data) => {
      const merchantId = String(data.profile.merchant_id);
      queryClient.setQueryData(customerKeys.wallet(merchantId), data.wallet);
      void queryClient.invalidateQueries({ queryKey: customerKeys.joinedMerchants() });
      void queryClient.invalidateQueries({ queryKey: customerKeys.membershipCards() });
    },
  });
}

export function useRedeemReward(merchantId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rewardId: string) => rewardApi.redeem(rewardId),
    onSuccess: () => {
      if (merchantId) {
        void queryClient.invalidateQueries({ queryKey: customerKeys.wallet(merchantId) });
        void queryClient.invalidateQueries({ queryKey: customerKeys.rewards(merchantId) });
        void queryClient.invalidateQueries({ queryKey: customerKeys.transactions(merchantId) });
      }
      void queryClient.invalidateQueries({ queryKey: customerKeys.profile() });
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => orderApi.cancel(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(customerKeys.orders(), (previous: unknown) => {
        if (!Array.isArray(previous)) return previous;
        return previous.map((order) =>
          order && typeof order === "object" && "id" in order && String(order.id) === updated.id
            ? updated
            : order,
        );
      });
    },
  });
}
