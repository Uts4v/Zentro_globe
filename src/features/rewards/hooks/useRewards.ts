import {
  useCustomerRewards,
  useCustomerWallet,
} from "@/features/customer-management/hooks/useCustomerData";

export function useRewards(selectedMerchantId: string | null) {
  const rewardsQuery = useCustomerRewards(selectedMerchantId);
  const walletQuery = useCustomerWallet(selectedMerchantId);

  return {
    rewards: rewardsQuery.data ?? [],
    points: walletQuery.data?.points_balance ?? 0,
    loading: Boolean(selectedMerchantId) && (rewardsQuery.isLoading || walletQuery.isLoading),
  };
}
