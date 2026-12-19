import { createContext, useContext } from "react";
import type { PwaState } from "../types";
import { getDismissCount, wasRecentlyDismissed } from "../install-dismissal";

export interface PwaContextValue extends PwaState {
  promptInstall: () => Promise<boolean>;
  dismissInstall: () => void;
  applyUpdate: () => Promise<void>;
}

export const PwaContext = createContext<PwaContextValue | null>(null);

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be used within PwaProvider");
  return ctx;
}

export function useInstallEligible(): boolean {
  const { isInstalled, isStandalone, isInstallable } = usePwa();

  if (isInstalled || isStandalone || !isInstallable) return false;
  if (wasRecentlyDismissed()) return false;
  if (getDismissCount() >= 3) return false;

  return true;
}
