// src/features/inventory/context.tsx
// Who is acting (owner or staff), what they may do, and screen navigation.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { InventoryRoot } from "@/features/inventory/api/inventory";
import { QK } from "./hooks/query-keys";
import { staffSession } from "@/shared/lib/staff-session";

export const P = {
  VIEW: "inventory.view",
  VIEW_COST: "inventory.view_cost",
  MANAGE_ITEMS: "inventory.manage_items",
  COUNT: "inventory.count",
  SUBMIT_COUNT: "inventory.submit_count",
  APPROVE_COUNT: "inventory.approve_count",
  RECEIVE: "inventory.receive",
  ADJUST: "inventory.adjust",
  APPROVE_ADJUSTMENT: "inventory.approve_adjustment",
  RECORD_WASTE: "inventory.record_waste",
  MANAGE_SUPPLIERS: "inventory.manage_suppliers",
  PURCHASE: "inventory.purchase",
  TRANSFER: "inventory.transfer",
  VIEW_REPORTS: "inventory.view_reports",
  MANAGE_SETTINGS: "inventory.manage_settings",
  IMPORT: "inventory.import",
} as const;

export type View =
  | "home"
  | "stock"
  | "count"
  | "actions"
  | "delivery"
  | "move"
  | "waste"
  | "fix"
  | "suppliers"
  | "reports"
  | "history"
  | "io"
  | "settings";

export interface NavParams {
  item?: number;
  count?: number;
  location?: number;
  report?: string;
  import?: number;
}

interface InventoryContextValue {
  root: InventoryRoot;
  can: (perm: string) => boolean;
  sym: string;
  view: View;
  params: NavParams;
  go: (view: View, params?: NavParams) => void;
  /** Refetch everything after a stock change. */
  refresh: () => void;
}

const Ctx = createContext<InventoryContextValue | null>(null);

export function useInventory() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useInventory must be used inside <InventoryProvider>");
  return value;
}

export function useStaffToken(): string {
  return useSyncExternalStore(
    (cb) => {
      const unsubscribe = staffSession.subscribe(cb);
      return () => {
        unsubscribe();
      };
    },
    () => staffSession.get()?.token ?? "",
    () => "",
  );
}

export function InventoryProvider({
  root,
  sym,
  view,
  params,
  go,
  children,
}: {
  root: InventoryRoot;
  sym: string;
  view: View;
  params: NavParams;
  go: (view: View, params?: NavParams) => void;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const token = useStaffToken();
  // Switching owner ↔ staff must never show data fetched for the other role.
  useEffect(() => {
    qc.removeQueries({ queryKey: QK.all, predicate: (q) => q.queryKey[1] !== "root" });
  }, [token, qc]);

  const can = useCallback((perm: string) => Boolean(root.permissions[perm]), [root]);
  const refresh = useCallback(() => {
    qc.invalidateQueries({ queryKey: QK.all });
  }, [qc]);
  return (
    <Ctx.Provider value={{ root, can, sym, view, params, go, refresh }}>{children}</Ctx.Provider>
  );
}
