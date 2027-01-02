import { useCallback, useEffect, useState } from "react";
import type { DateRange } from "@/shared/components/DateRangeSelector";
import { analyticsApi } from "../api/analytics";
import type { AnalyticsData } from "../types/analytics.types";

export function useMerchantAnalytics(dateRange: DateRange) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [refreshing, setRefreshing] = useState(false);

  const loadAnalytics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const d = await analyticsApi.merchant(undefined, dateRange.dateFrom, dateRange.dateTo);
        setData(d);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Failed to load analytics");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateRange.dateFrom, dateRange.dateTo],
  );

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return { data, loading, error, setError, refreshing, loadAnalytics };
}
