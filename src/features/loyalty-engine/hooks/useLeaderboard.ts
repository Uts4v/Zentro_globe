import {
  useCustomerProfile,
  useCustomerWallet,
  useLeaderboardData,
  type LeaderboardEntry,
} from "@/features/customer-management/hooks/useCustomerData";

export function useLeaderboard(selectedMerchantId: string | null) {
  const enabled = Boolean(selectedMerchantId);
  const profileQuery = useCustomerProfile(enabled);
  const walletQuery = useCustomerWallet(selectedMerchantId);
  const leaderboardQuery = useLeaderboardData(selectedMerchantId, 50);

  const profileData = profileQuery.data;
  const profile = profileData ? { id: profileData.id, full_name: profileData.full_name } : null;
  const leaders: LeaderboardEntry[] = leaderboardQuery.data ?? [];
  const myRank = profileData
    ? (leaders.find((entry) => String(entry.customer_id) === String(profileData.id))?.rank ?? null)
    : null;

  return {
    profile,
    wallet: walletQuery.data ?? null,
    leaders,
    myRank,
    loading:
      enabled && (profileQuery.isLoading || walletQuery.isLoading || leaderboardQuery.isLoading),
  };
}
