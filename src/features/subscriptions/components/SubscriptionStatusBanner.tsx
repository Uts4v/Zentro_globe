import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Clock, ShieldAlert, Sparkles } from "lucide-react";
import type { SubscriptionEntitlements } from "../types";

interface CountdownInfo {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  totalDays: number;
  elapsedDays: number;
  progressPct: number;
  expiresLabel: string;
}

export function computeCountdown(
  endIso: string | null | undefined,
  totalDays: number,
  nowMs: number,
): CountdownInfo | null {
  if (!endIso) return null;
  const endMs = new Date(endIso).getTime();
  if (!Number.isFinite(endMs)) return null;

  const diffMs = endMs - nowMs;
  const safeTotal = Math.max(1, totalDays || 14);
  const expiresLabel = new Date(endMs).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (diffMs <= 0) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      totalDays: safeTotal,
      elapsedDays: safeTotal,
      progressPct: 100,
      expiresLabel,
    };
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const remainingFraction = diffMs / (safeTotal * 24 * 60 * 60 * 1000);
  const elapsedFraction = Math.min(1, Math.max(0, 1 - remainingFraction));
  const elapsedDays = Math.min(safeTotal, Math.max(1, Math.ceil(elapsedFraction * safeTotal)));

  return {
    expired: false,
    days,
    hours,
    minutes,
    totalDays: safeTotal,
    elapsedDays,
    progressPct: Math.round(elapsedFraction * 100),
    expiresLabel,
  };
}

export function formatTimeLeft(info: CountdownInfo): string {
  if (info.expired) return "Expired";
  if (info.days > 0) {
    return `${info.days}d ${info.hours}h left`;
  }
  if (info.hours > 0) {
    return `${info.hours}h ${info.minutes}m left`;
  }
  return `${Math.max(1, info.minutes)}m left`;
}

function useLiveNowMs(enabled: boolean): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [enabled]);
  return nowMs;
}

/** Compact live countdown pill for the sticky Merchant Workspace header. */
export function TrialCountdownPill({
  subscription,
  isStaff,
}: {
  subscription?: SubscriptionEntitlements | null;
  isStaff?: boolean;
}) {
  const active = Boolean(
    subscription &&
      subscription.has_subscription &&
      !isStaff &&
      (subscription.status === "trialing" ||
        subscription.status === "past_due" ||
        subscription.status === "suspended"),
  );
  const nowMs = useLiveNowMs(active);

  if (!active || !subscription) return null;

  if (subscription.status === "suspended") {
    return (
      <Link
        to="/merchant/subscription"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-3 text-xs font-bold text-destructive transition-opacity hover:opacity-85"
      >
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Plan paused</span>
      </Link>
    );
  }

  if (subscription.status === "past_due") {
    const info = computeCountdown(subscription.grace_period_ends_at, 7, nowMs);
    const label = info
      ? `Grace · ${formatTimeLeft(info)}`
      : `Grace · ${subscription.grace_days_remaining ?? 0}d left`;
    return (
      <Link
        to="/merchant/subscription"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-100 px-3 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </Link>
    );
  }

  // status === "trialing"
  const totalDays = subscription.trial_total_days ?? 14;
  const info = computeCountdown(
    subscription.trial_ends_at || subscription.current_period_end,
    totalDays,
    nowMs,
  );
  const daysLeft = subscription.days_remaining ?? info?.days ?? 0;
  const urgent = daysLeft <= 3;

  return (
    <Link
      to="/merchant/subscription"
      title={info ? `Free trial expires on ${info.expiresLabel}` : "Manage free trial"}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors ${
        urgent
          ? "border-amber-400/70 bg-amber-100 text-amber-950 hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
          : "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
      }`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">
        Trial · {info ? formatTimeLeft(info) : `${daysLeft}d left`}
      </span>
    </Link>
  );
}

export function SubscriptionStatusBanner({
  subscription,
  isStaff,
}: {
  subscription?: SubscriptionEntitlements | null;
  isStaff?: boolean;
}) {
  const needsTick = Boolean(
    subscription?.has_subscription &&
      (subscription.status === "trialing" || subscription.status === "past_due"),
  );
  const nowMs = useLiveNowMs(needsTick);

  if (!subscription || !subscription.has_subscription) return null;

  if (subscription.status === "suspended" || subscription.status === "cancelled") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive lg:px-8"
      >
        <span className="flex items-center gap-2 font-medium">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Subscription paused:</strong> POS billing and new customer orders are paused
            while your historical data remains safe.
          </span>
        </span>
        {!isStaff && (
          <Link
            to="/merchant/subscription"
            className="inline-flex min-h-[36px] items-center rounded-lg bg-destructive px-3.5 text-xs font-bold text-destructive-foreground hover:opacity-90"
          >
            Renew now
          </Link>
        )}
      </div>
    );
  }

  if (subscription.status === "past_due") {
    const info = computeCountdown(subscription.grace_period_ends_at, 7, nowMs);
    const days = subscription.grace_days_remaining ?? 0;
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100 lg:px-8"
      >
        <span className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            <strong>7-day grace period:</strong>{" "}
            {info && !info.expired ? (
              <>
                <strong className="tabular-nums">{formatTimeLeft(info)}</strong> (ends{" "}
                {info.expiresLabel}) before POS and new orders pause.
              </>
            ) : days > 0 ? (
              `${days} day${days === 1 ? "" : "s"} left before account features are limited.`
            ) : (
              "Grace period ends today."
            )}
          </span>
        </span>
        {!isStaff && (
          <Link
            to="/merchant/subscription"
            className="inline-flex min-h-[36px] items-center rounded-lg bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Renew subscription
          </Link>
        )}
      </div>
    );
  }

  if (subscription.status === "trialing" && !isStaff) {
    const totalDays = subscription.trial_total_days ?? 14;
    const endIso = subscription.trial_ends_at || subscription.current_period_end;
    const info = computeCountdown(endIso, totalDays, nowMs);
    const days = subscription.days_remaining ?? info?.days ?? 0;
    const urgent = days <= 3;

    return (
      <div
        role="status"
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 text-xs lg:px-8 ${
          urgent
            ? "border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
            : "border-primary/20 bg-primary/5 text-foreground"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              urgent
                ? "bg-amber-200/80 text-amber-950 dark:bg-amber-900 dark:text-amber-100"
                : "bg-primary/15 text-primary"
            }`}
          >
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            {totalDays}-Day Free Trial
          </span>

          <span className="flex items-center gap-1.5 font-medium">
            <Clock className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
            {info && !info.expired ? (
              <span>
                <strong className="tabular-nums">
                  {days} day{days === 1 ? "" : "s"} left
                </strong>{" "}
                <span className="opacity-75">
                  ({formatTimeLeft(info)} · expires {info.expiresLabel})
                </span>
              </span>
            ) : (
              <strong>Trial ends today.</strong>
            )}
          </span>

          {info && (
            <span className="hidden items-center gap-2 sm:inline-flex">
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                <span
                  className={`block h-full rounded-full transition-all ${
                    urgent ? "bg-amber-600" : "bg-primary"
                  }`}
                  style={{ width: `${Math.max(7, info.progressPct)}%` }}
                />
              </span>
              <span className="text-[11px] font-semibold opacity-75 tabular-nums">
                Day {info.elapsedDays}/{info.totalDays}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/merchant/subscription"
            className={`inline-flex min-h-[32px] items-center rounded-lg px-3 text-xs font-bold transition-colors ${
              urgent
                ? "bg-amber-600 text-white hover:bg-amber-700"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            View plans &amp; renew
          </Link>
        </div>
      </div>
    );
  }

  if (
    subscription.status === "active" &&
    !isStaff &&
    subscription.days_remaining !== null &&
    subscription.days_remaining <= 7
  ) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50/70 px-4 py-2 text-xs text-amber-950 lg:px-8"
      >
        <span className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            Your <strong>{subscription.plan_name}</strong> plan renews in{" "}
            <strong>
              {subscription.days_remaining} day{subscription.days_remaining === 1 ? "" : "s"}
            </strong>
            .
          </span>
        </span>
        <Link
          to="/merchant/subscription"
          className="inline-flex min-h-[32px] items-center rounded-lg border border-amber-400 bg-white px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
        >
          Renew early
        </Link>
      </div>
    );
  }

  return null;
}
