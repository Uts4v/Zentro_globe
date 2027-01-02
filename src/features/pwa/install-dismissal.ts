export const DISMISSED_KEY = "zentro_install_dismissed_at";
export const DISMISSED_COUNT_KEY = "zentro_install_dismiss_count";

export function wasRecentlyDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ts = localStorage.getItem(DISMISSED_KEY);
    if (!ts) return false;
    const elapsed = Date.now() - Number(ts);
    return elapsed < 7 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function getDismissCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    return Number(localStorage.getItem(DISMISSED_COUNT_KEY) || "0");
  } catch {
    return 0;
  }
}
