import { useCustomerMissions } from "@/features/customer-management/hooks/useCustomerData";

export function useMissions(merchantId?: string | null) {
  const query = useCustomerMissions(merchantId);
  return { missions: query.data ?? [], loading: query.isLoading };
}
