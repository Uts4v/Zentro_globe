import { useCallback, useEffect, useState } from "react";
import type { DateRange } from "@/shared/components/DateRangeSelector";
import {
  reportsApi,
  type SalesReportResponse,
  type PaymentAnalyticsResponse,
} from "../api/reports";

export function useMerchantReports(dateRange: DateRange) {
  const [salesData, setSalesData] = useState<SalesReportResponse | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const [sales, payments] = await Promise.all([
          reportsApi.sales({
            date_from: dateRange.dateFrom,
            date_to: dateRange.dateTo,
          }),
          reportsApi.payments({
            date_from: dateRange.dateFrom,
            date_to: dateRange.dateTo,
          }),
        ]);
        setSalesData(sales);
        setPaymentData(payments);
      } catch (e: unknown) {
        setError((e as { message?: string } | null)?.message || "Failed to load reports");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateRange.dateFrom, dateRange.dateTo],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  return { salesData, paymentData, loading, error, setError, refreshing, loadData };
}
