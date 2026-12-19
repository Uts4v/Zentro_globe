import { useEffect, useState } from "react";
import type { Reward } from "@/shared/types/api.types";
import { customerApi } from "@/features/customer-management/api/customer";
import { rewardApi } from "../api/rewards";

export function useRewards(selectedMerchantId: string | null) {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [points, setPoints] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!selectedMerchantId) {
      setRewards([]);
      setPoints(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      rewardApi
        .list(selectedMerchantId)
        .then(setRewards)
        .catch(() => setRewards([])),
      customerApi
        .getWallet(selectedMerchantId)
        .then((w) => setPoints(w?.points_balance ?? 0))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [selectedMerchantId]);

  return { rewards, points, setPoints, loading };
}
