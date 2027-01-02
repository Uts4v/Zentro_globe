import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  useCustomerMissions,
  useCustomerPunchCards,
  useCustomerTransactions,
  useJoinedMerchants,
  useMembershipCards,
  useMerchantBySlug,
} from "@/features/customer-management/hooks/useCustomerData";
import { type CustomerPunchCard } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { PunchCardProofModal } from "@/features/punch-cards/components/PunchCardProofModal";
import {
  formatMissionGoal,
  formatMissionProgress,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { ArrowLeft, QrCode, ArrowRightLeft, Gift, ChevronRight } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { LoyaltyCard } from "./LoyaltyCard";
import { MembershipProgress } from "./MembershipProgress";

function DetailSkeleton() {
  return (
    <div role="status" className="space-y-4 pb-10 pt-5">
      <span className="sr-only">Loading membership card</span>
      <div className="h-10 w-40 motion-safe:animate-pulse rounded-xl bg-muted" />
      <div className="h-[260px] motion-safe:animate-pulse rounded-[28px] bg-muted" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 motion-safe:animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 motion-safe:animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-40 motion-safe:animate-pulse rounded-3xl bg-muted" />
    </div>
  );
}

export function MembershipCardDetail({ merchantSlug }: { merchantSlug: string }) {
  const { user } = useAuth();
  const transferCode = user?.customer_profile?.transfer_code;

  const [showQr, setShowQr] = useState(true);
  const [proofCard, setProofCard] = useState<CustomerPunchCard | null>(null);

  const cardsQuery = useMembershipCards();
  const card = useMemo(
    () => cardsQuery.data?.find((c) => c.merchant.slug === merchantSlug) ?? null,
    [cardsQuery.data, merchantSlug],
  );
  const joinedQuery = useJoinedMerchants();
  const joined = joinedQuery.data?.find((m) => m.merchant_slug === merchantSlug);
  const merchantQuery = useMerchantBySlug(merchantSlug, joinedQuery.isFetched && !joined);
  const merchantId = joined?.merchant_id
    ? String(joined.merchant_id)
    : merchantQuery.data?.id
      ? String(merchantQuery.data.id)
      : null;
  const detailEnabled = Boolean(card) && Boolean(merchantId);
  const transactionsQuery = useCustomerTransactions(merchantId, detailEnabled);
  const missionsQuery = useCustomerMissions(merchantId, detailEnabled);
  const punchCardsQuery = useCustomerPunchCards(merchantId, detailEnabled);

  const loading = cardsQuery.isPending;
  const error =
    cardsQuery.error instanceof Error
      ? cardsQuery.error.message
      : cardsQuery.error
        ? "Failed to load card"
        : !cardsQuery.isLoading && !card
          ? "Card not found"
          : null;
  const transactions = transactionsQuery.data ?? [];
  const txLoading =
    detailEnabled && (transactionsQuery.isLoading || (!merchantId && !joinedQuery.isFetched));
  const missions = missionsQuery.data ?? [];
  const missionsLoading = detailEnabled && missionsQuery.isLoading;
  const punchCards = punchCardsQuery.data ?? { active: [], completed: [] };
  const punchLoading = detailEnabled && punchCardsQuery.isLoading;

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error || !card) {
    return (
      <section className="grid justify-items-center px-5 pb-10 pt-20 text-center">
        <h1 className="font-display text-2xl font-semibold">Card unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error || "Card not found"}</p>
        <Link
          to="/cards"
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-ember underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to cards
        </Link>
      </section>
    );
  }

  const merchantName = card.merchant?.name || "Zentro";
  return (
    <>
      <div className="mx-auto max-w-[1080px] pb-8">
        <Link
          to="/cards"
          className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Wallet
        </Link>

        <h1 className="mb-4 text-[28px] font-bold tracking-tight wrap-anywhere md:text-[34px]">
          {merchantName}
        </h1>
        <div className="grid gap-5 md:grid-cols-2 md:gap-7">
          <div className="mx-auto w-full min-w-0 max-w-[510px]">
            <LoyaltyCard card={card} />
            <div className="mt-5 rounded-[22px] border border-border bg-card card-shadow">
              <button
                type="button"
                aria-expanded={showQr}
                onClick={() => setShowQr(!showQr)}
                className="flex min-h-[60px] w-full items-center gap-2 rounded-[22px] px-5 text-sm font-bold hover:bg-muted/50"
              >
                <QrCode className="size-5 text-primary" aria-hidden="true" />
                {showQr ? "Hide QR code" : "Show QR code"}
                <ChevronRight
                  className={`ml-auto size-4 transition-transform ${showQr ? "rotate-90" : ""}`}
                />
              </button>
              {showQr && (
                <div className="flex flex-col items-center gap-3 pb-5 text-center text-sm text-muted-foreground">
                  {transferCode ? (
                    <>
                      <QRCodeSVG
                        value={`zentro-transfer:${transferCode}`}
                        title="Your membership QR code"
                        size={186}
                        marginSize={4}
                        className="rounded-[16px] bg-white"
                      />
                      Show at the counter to earn or redeem points
                    </>
                  ) : (
                    "No transfer code available"
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="min-w-0">
            <MembershipProgress card={card} />
            {/* Punch Cards */}
            <section className="mt-6">
              <h3 className="font-display mb-3 text-xl text-foreground">Punch Cards</h3>
              {punchLoading ? (
                <div className="glass rounded-3xl p-6 text-center">
                  <div className="mx-auto h-5 w-32 motion-safe:animate-pulse rounded-full bg-muted" />
                </div>
              ) : [...punchCards.completed, ...punchCards.active].length === 0 ? (
                <div className="glass rounded-3xl p-6 text-center">
                  <p className="text-xs text-muted-foreground">No punch cards at this merchant.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {[...punchCards.completed, ...punchCards.active].map((pc) => (
                    <div key={pc.id} className="glass-strong rounded-2xl p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-foreground">{pc.merchant_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {pc.current_stamps}/{pc.punch_card?.stamps_required ?? 10} stamps
                          </p>
                        </div>
                        {pc.is_completed && (
                          <button
                            onClick={() => setProofCard(pc)}
                            className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                          >
                            Ready to redeem
                          </button>
                        )}
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist">
                        <div
                          className="h-full rounded-full gradient-ember transition-all"
                          style={{
                            width: `${Math.min((pc.current_stamps / (pc.punch_card?.stamps_required ?? 10)) * 100, 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Missions */}
            <section className="mt-6">
              <h3 className="font-display mb-3 text-xl text-foreground">Missions</h3>
              {missionsLoading ? (
                <div className="glass rounded-3xl p-6 text-center">
                  <div className="mx-auto h-5 w-32 motion-safe:animate-pulse rounded-full bg-muted" />
                </div>
              ) : missions.length === 0 ? (
                <div className="glass rounded-3xl p-6 text-center">
                  <p className="text-xs text-muted-foreground">No missions at this merchant.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {missions.map((m) => {
                    const pct = Math.min((m.current_count / m.target_count) * 100, 100);
                    const done = m.is_completed || m.current_count >= m.target_count;
                    return (
                      <div key={m.id} className="glass-strong rounded-2xl p-4">
                        <div className="flex items-start gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ember-soft text-xl">
                            {m.icon || "🎯"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-medium text-foreground">
                                {m.title}
                              </p>
                              <span className="font-display shrink-0 whitespace-nowrap text-xs text-ember">
                                {formatMissionProgress(m)}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="shrink-0 rounded-full bg-ember-soft px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ember">
                                {getMissionTypeLabel(m.mission_type)}
                              </span>
                              <span className="text-[11px] font-semibold text-foreground/80">
                                {formatMissionGoal(m)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {m.description}
                            </p>
                            {m.linked_menu_item_name && (
                              <p className="mt-1 text-[11px] font-medium text-ember">
                                Buy {m.linked_menu_item_name} {m.target_count}x
                              </p>
                            )}
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${done ? "bg-ink" : "gradient-ember"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between">
                              <p className="text-[11px] text-muted-foreground">
                                +{m.reward_points} pts
                              </p>
                              {done && (
                                <span className="rounded-full bg-slate-900 dark:bg-white px-2 py-0.5 text-[9px] uppercase tracking-widest text-white dark:text-slate-900">
                                  Done ✓
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
        {/* Recent Transactions */}
        <section className="mt-6">
          <h3 className="font-display mb-3 text-xl text-foreground">Transactions</h3>
          {txLoading ? (
            <div className="glass rounded-3xl p-6 text-center">
              <div className="mx-auto h-5 w-32 motion-safe:animate-pulse rounded-full bg-muted" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="glass rounded-3xl p-6 text-center">
              <p className="text-xs text-muted-foreground">No transactions yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 8).map((tx) => (
                <div
                  key={tx.id}
                  className="glass rounded-2xl p-3.5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground capitalize">
                      {tx.transaction_type.toLowerCase().replace("_", " ")}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`text-sm font-bold ${tx.points >= 0 ? "text-emerald-600" : "text-rose-600"}`}
                    >
                      {tx.points > 0 ? "+" : ""}
                      {tx.points} pts
                    </p>
                    <p className="text-[10px] text-muted-foreground">Bal: {tx.balance_after}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {/* Transfer CTA */}
          {card.transfer_enabled && (
            <Link
              to="/transfers"
              search={{ code: undefined }}
              className="flex items-center justify-between glass rounded-2xl p-4 transition-all hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-ember-soft">
                  <ArrowRightLeft className="h-5 w-5 text-ember" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Send Points</p>
                  <p className="text-xs text-muted-foreground">
                    Transfer to a friend at this merchant
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          )}

          {/* Visit merchant CTA */}
          <Link
            to="/m/$slug"
            params={{ slug: merchantSlug }}
            className="flex items-center justify-between glass rounded-2xl p-4 transition-all hover:bg-muted/50"
          >
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-muted text-lg">
                <Gift className="h-5 w-5 text-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Visit Store</p>
                <p className="text-xs text-muted-foreground">View menu & specials</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {proofCard && (
        <PunchCardProofModal
          card={proofCard}
          onClose={() => setProofCard(null)}
          onRedeemed={() => {
            setProofCard(null);
            void punchCardsQuery.refetch();
          }}
        />
      )}
    </>
  );
}
