import { formatCurrency } from "@/shared/lib/currency";

type MissionLike = {
  mission_type?: string | null;
  target_count?: number | null;
  current_count?: number | null;
  currency_symbol?: string | null;
};

export const MISSION_TYPE_OPTIONS = [
  {
    value: "order_count",
    label: "Order count",
    hint: "Customers complete the mission by placing orders.",
  },
  {
    value: "spend_amount",
    label: "Spend amount",
    hint: "Customers complete the mission by spending a set amount.",
  },
  {
    value: "visit_streak",
    label: "Visit streak",
    hint: "Customers complete the mission by visiting on consecutive days.",
  },
] as const;

const MISSION_TYPE_LABELS: Record<string, string> = {
  order_count: "Order count",
  spend_amount: "Spend amount",
  visit_streak: "Visit streak",
  purchase: "Purchase",
  visit: "Visit",
  referral: "Referral",
  special: "Special",
};

function normalizeType(type?: string | null) {
  return (type ?? "").trim().toLowerCase();
}

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm;
}

function currencySymbolFor(mission: MissionLike) {
  return mission.currency_symbol?.trim() || "Rs";
}

export function getMissionTypeLabel(type?: string | null): string {
  const key = normalizeType(type);
  if (!key) return "Mission";
  if (MISSION_TYPE_LABELS[key]) return MISSION_TYPE_LABELS[key];
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatMissionGoal(mission: MissionLike): string {
  const type = normalizeType(mission.mission_type);
  const target = Math.max(0, Number(mission.target_count) || 0);
  const symbol = currencySymbolFor(mission);

  switch (type) {
    case "order_count":
      return `Place ${target} ${plural(target, "order")}`;
    case "spend_amount":
      return `Spend ${formatCurrency(target, symbol, 0)}`;
    case "visit_streak":
      return `Visit ${target} ${plural(target, "day")} in a row`;
    case "purchase":
      return `Make ${target} ${plural(target, "purchase")}`;
    case "visit":
      return `Visit ${target} ${plural(target, "time", "times")}`;
    case "referral":
      return `Refer ${target} ${plural(target, "friend")}`;
    default:
      return `Complete ${target}`;
  }
}

export function formatMissionProgress(mission: MissionLike): string {
  const type = normalizeType(mission.mission_type);
  const current = Math.max(0, Number(mission.current_count) || 0);
  const target = Math.max(0, Number(mission.target_count) || 0);
  const symbol = currencySymbolFor(mission);

  switch (type) {
    case "order_count":
      return `${current} / ${target} ${plural(target, "order")}`;
    case "spend_amount":
      return `${formatCurrency(current, symbol, 0)} / ${formatCurrency(target, symbol, 0)}`;
    case "visit_streak":
      return `${current} / ${target} ${plural(target, "day")}`;
    case "purchase":
      return `${current} / ${target} ${plural(target, "purchase")}`;
    case "visit":
      return `${current} / ${target} ${plural(target, "visit")}`;
    case "referral":
      return `${current} / ${target} ${plural(target, "referral")}`;
    default:
      return `${current} / ${target}`;
  }
}

export function formatMissionTarget(mission: MissionLike): string {
  const type = normalizeType(mission.mission_type);
  const target = Math.max(0, Number(mission.target_count) || 0);
  const symbol = currencySymbolFor(mission);

  switch (type) {
    case "order_count":
      return `${target} ${plural(target, "order")}`;
    case "spend_amount":
      return formatCurrency(target, symbol, 0);
    case "visit_streak":
      return `${target} ${plural(target, "day")}`;
    case "purchase":
      return `${target} ${plural(target, "purchase")}`;
    case "visit":
      return `${target} ${plural(target, "visit")}`;
    case "referral":
      return `${target} ${plural(target, "referral")}`;
    default:
      return String(target);
  }
}

export function getMissionTargetFieldLabel(type?: string | null, currencySymbol = "Rs") {
  const key = normalizeType(type);
  switch (key) {
    case "order_count":
      return "Target orders";
    case "spend_amount":
      return `Target amount (${currencySymbol})`;
    case "visit_streak":
      return "Target days";
    default:
      return "Target";
  }
}
