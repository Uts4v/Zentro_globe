import { useLeaderboard } from "../hooks/useLeaderboard";
import { useStore } from "@/shared/lib/store";
import { MobileShell, TopBar } from "@/shared/components/MobileShell";


import { LeaderboardMemberSummary } from "../components/LeaderboardMemberSummary";
import { LeaderboardPodium } from "../components/LeaderboardPodium";
import { LeaderboardRankings } from "../components/LeaderboardRankings";
import { LeaderboardTierGuide } from "../components/LeaderboardTierGuide";
import { getTier } from "../components/LeaderboardPresentation";

export function LeaderboardPage() {
  const { selectedMerchantId } = useStore();
  const { profile, wallet, leaders, myRank, loading } = useLeaderboard(selectedMerchantId);

  const points = wallet?.points_balance ?? 0;
  const tier = getTier(points);

  return (
    <MobileShell>
      <TopBar />
      <div className="px-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Rankings</p>
        <h1 className="font-display mt-1 text-4xl text-foreground">Leaderboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Top customers at your current store.</p>
      </div>

      {!selectedMerchantId && !loading && (
        <p className="mt-8 px-5 text-center text-sm text-muted-foreground">
          Open a store via QR code to see the leaderboard.
        </p>
      )}

      {loading && <p className="mt-8 text-center text-sm text-muted-foreground">Loading…</p>}

      {!loading && selectedMerchantId && profile && (
        <>
          {/* Your rank card */}
          <LeaderboardMemberSummary
            myRank={myRank}
            profile={profile}
            tier={tier}
            points={points}
            wallet={wallet}
          />

          {/* Podium */}
          {leaders.length >= 3 && (
            <LeaderboardPodium leaders={leaders} />
          )}

          {/* Full list */}
          <LeaderboardRankings leaders={leaders} profile={profile} />

          {/* Tier milestones */}
          <LeaderboardTierGuide points={points} tier={tier} />
        </>
      )}
    </MobileShell>
  );
}
