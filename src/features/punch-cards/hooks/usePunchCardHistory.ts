import { useEffect, useState } from "react";
import type { PunchCardHistory, PunchCardEventType } from "@/shared/types/api.types";
import { punchCardApi } from "../api/punch-cards";

export function usePunchCardHistory(
  filter: "ALL" | PunchCardEventType,
  cardFilter: string,
  search: string,
) {
  const [data, setData] = useState<PunchCardHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextFilter = filter, nextCard = cardFilter, nextSearch = search) {
    setLoading(true);
    setError("");
    try {
      const res = await punchCardApi.history({
        event_type: nextFilter === "ALL" ? undefined : nextFilter,
        card: nextCard === "all" ? undefined : nextCard,
        customer: nextSearch.trim() || undefined,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load punch card history");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load("ALL", "all", "").catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      load().catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, cardFilter, search]);

  return { data, loading, error, load };
}
