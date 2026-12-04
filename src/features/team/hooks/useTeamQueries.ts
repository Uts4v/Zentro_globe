import { useQuery } from "@tanstack/react-query";
import { teamApi } from "@/features/team/api/team";

export function useTeamAccessQuery(token: string) {
  return useQuery({
    queryKey: ["access", token],
    queryFn: teamApi.me,
    // Role changes should show up promptly without a new sign-in.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchInterval: token ? 60_000 : false,
  });
}

export function useStaffPicker(open: boolean) {
  return useQuery({
    queryKey: ["staff-picker"],
    queryFn: teamApi.staffWorkers,
    enabled: open,
  });
}

export function useStaffUnlockPicker(open: boolean) {
  return useQuery({
    queryKey: ["staff-picker", "unlock"],
    queryFn: teamApi.staffWorkers,
    enabled: open,
  });
}

export function useTeamRoles() {
  return useQuery({ queryKey: ["team", "roles"], queryFn: teamApi.roles });
}

export function useTeamEmployees() {
  return useQuery({ queryKey: ["team", "employees"], queryFn: teamApi.employees });
}
