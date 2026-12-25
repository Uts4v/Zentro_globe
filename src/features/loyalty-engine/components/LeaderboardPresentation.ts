export const TIER_CONFIG = [
  { name: "Bronze", min: 0, color: "bg-amber-700", dot: "bg-amber-700" },
  { name: "Silver", min: 500, color: "bg-gray-400", dot: "bg-gray-400" },
  { name: "Gold", min: 2000, color: "bg-yellow-500", dot: "bg-yellow-500" },
  { name: "Platinum", min: 5000, color: "bg-purple-500", dot: "bg-purple-500" },
];

export function getTier(pts: number) {
  return [...TIER_CONFIG].reverse().find((t) => pts >= t.min) ?? TIER_CONFIG[0];
}
