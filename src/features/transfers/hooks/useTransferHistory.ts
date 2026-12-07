import { useEffect, useState } from "react";
import type { PointTransaction } from "@/shared/types/api.types";
import { transferApi } from "../api/transfers";

export function useTransferHistory(merchantId?: string, refreshKey?: number) {
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    transferApi
      .customerList(merchantId)
      .then((data) => setTransactions(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [merchantId, refreshKey]);

  return { transactions, loading };
}
