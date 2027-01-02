import { useQuery } from "@tanstack/react-query";
import { financeQueryKey } from "./query-keys";
import { financeApi } from "@/features/accounts/api/finance";
import type { Book, Period } from "@/features/accounts/api/finance";

export function useFinanceSuppliers() {
  return useQuery({ queryKey: [financeQueryKey, "suppliers"], queryFn: financeApi.suppliers });
}

export function useFinanceSupplier(id: number) {
  return useQuery({
    queryKey: [financeQueryKey, "supplier", id],
    queryFn: () => financeApi.supplier(id),
  });
}

export function useFinanceSalaries(month: string) {
  return useQuery({
    queryKey: [financeQueryKey, "salaries", month],
    queryFn: () => financeApi.salaries(month || undefined),
  });
}

export function useFinanceSalaryStaff() {
  return useQuery({ queryKey: [financeQueryKey, "salary-staff"], queryFn: financeApi.salaryStaff });
}

export function useFinanceSettings() {
  return useQuery({ queryKey: [financeQueryKey, "settings"], queryFn: financeApi.settings });
}

export function useFinanceSummary(period: Period) {
  return useQuery({
    queryKey: [financeQueryKey, "summary", period.from, period.to],
    queryFn: () => financeApi.summary(period),
  });
}

export function useFinanceBook(account: "cash" | "bank", period: Period) {
  return useQuery<Book>({
    queryKey: [financeQueryKey, account, period.from, period.to],
    queryFn: () => (account === "cash" ? financeApi.cash(period) : financeApi.bank(period)),
  });
}

export function useFinanceOnline(period: Period) {
  return useQuery({
    queryKey: [financeQueryKey, "online", period.from, period.to],
    queryFn: () => financeApi.online(period),
  });
}

export function useFinanceExpenses(period: Period, showCancelled: boolean) {
  return useQuery({
    queryKey: [financeQueryKey, "expenses", period.from, period.to, showCancelled],
    queryFn: () => financeApi.entries(period, "expense,other_income", showCancelled),
  });
}
