import { useEffect, useState } from "react";
import { customerApi } from "@/features/customer-management/api/customer";
import { leaderboardApi } from "../api/leaderboard";

type LeaderEntry = {
  rank: number;
  customer_id: string;
  full_name: string | null;
  loyalty_points: number;
  tier: string;
  streak_days: number;
};

export function useLeaderboard(selectedMerchantId: string | null) {
  const [profile, setProfile] = useState<{ id: string; full_name: string | null } | null>(null);
  const [wallet, setWallet] = useState<{
    points_balance: number;
    tier_level: string;
    streak_days: number;
    order_count: number;
  } | null>(null);
  const [leaders, setLeaders] = useState<LeaderEntry[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!selectedMerchantId) {
        setProfile(null);
        setWallet(null);
        setLeaders([]);
        setMyRank(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [p, w, lb] = await Promise.all([
          customerApi.profile(),
          customerApi.getWallet(selectedMerchantId),
          leaderboardApi.get(selectedMerchantId, 50),
        ]);
        setProfile({ id: p.id, full_name: p.full_name });
        setWallet(w);
        setLeaders(lb as LeaderEntry[]);
        const mine = (lb as LeaderEntry[]).find((e) => String(e.customer_id) === String(p.id));
        setMyRank(mine ? mine.rank : null);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [selectedMerchantId]);

  return { profile, wallet, leaders, myRank, loading };
}
