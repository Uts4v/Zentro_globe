import { useQuery } from "@tanstack/react-query";
import { areaApi } from "@/features/team/api/team";
import { merchantApi } from "@/features/merchant-management/api/merchants";

export function useTableAreas() {
  return useQuery({ queryKey: ["tables", "areas"], queryFn: areaApi.list });
}

export function useTableMerchantProfile() {
  return useQuery({ queryKey: ["merchant", "me"], queryFn: merchantApi.me });
}
