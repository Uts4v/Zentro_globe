import { useQuery, keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { inventoryApi } from "@/features/inventory/api/inventory";
import { menuApi } from "@/features/catalog/api/menu";
import type { InventoryItem } from "../api/inventory";

import { QK } from "./query-keys";

export function useInventoryRoot(token: string) {
  return useQuery({ queryKey: QK.root(token), queryFn: inventoryApi.root, staleTime: 60_000 });
}

export function useInventoryOverview() {
  return useQuery({
    queryKey: ["inventory", "overview"],
    queryFn: inventoryApi.overview,
  });
}

export function useInventoryItemSearch(
  q: string,
  locationId: number | null | undefined,
  open: boolean,
) {
  return useQuery({
    queryKey: ["inventory", "picker", q, locationId ?? null],
    queryFn: () => inventoryApi.items({ q: q || undefined, page_size: 15, location: undefined }),
    enabled: open,
    staleTime: 15_000,
  });
}

export function useInventoryMenuItems(open: boolean, showAdvanced: boolean) {
  return useQuery({
    queryKey: ["inventory", "menu-items"],
    queryFn: () => menuApi.myItems(),
    enabled: open && showAdvanced,
    staleTime: 300_000,
  });
}

export function useInventoryItemDetails(itemId: number | null) {
  return useQuery({
    queryKey: ["inventory", "item", itemId],
    queryFn: () => inventoryApi.itemDetail(itemId as number),
    enabled: itemId !== null,
  });
}

export function useInventoryItemMovements(itemId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: ["inventory", "item-history", itemId],
    queryFn: () => inventoryApi.itemMovements(itemId as number, { page_size: 5 }),
    enabled: itemId !== null && enabled,
  });
}

export function useInventoryStock(
  q: string,
  status: string,
  location: number | null,
  category: number | null,
  page: number,
  pageSize: number,
) {
  return useQuery({
    queryKey: ["inventory", "items", { q, status, location, category, page }],
    queryFn: () =>
      inventoryApi.items({
        q: q || undefined,
        status: status || undefined,
        location: location ?? undefined,
        category: category ?? undefined,
        page,
        page_size: pageSize,
        with_counts: 1,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useOpenInventoryCounts() {
  return useQuery({
    queryKey: ["inventory", "counts", "open"],
    queryFn: () => inventoryApi.counts({ status: "IN_PROGRESS,SUBMITTED", page_size: 20 }),
  });
}

export function useInventoryCount(countId: number) {
  return useQuery({
    queryKey: ["inventory", "count", countId],
    queryFn: () => inventoryApi.countDetail(countId),
  });
}

export function usePendingInventoryAdjustments(enabled: boolean) {
  return useQuery({
    queryKey: ["inventory", "adjustments", "pending"],
    queryFn: () => inventoryApi.adjustments({ status: "PENDING", page_size: 50 }),
    enabled,
  });
}

export function useInventorySelectedItem(item: InventoryItem | null) {
  return useQuery({
    queryKey: ["inventory", "item", item?.id],
    queryFn: () => inventoryApi.itemDetail(item!.id),
    enabled: Boolean(item),
  });
}

export function useInventoryHistoryItem(itemId: number | undefined) {
  return useQuery({
    queryKey: ["inventory", "item", itemId],
    queryFn: () => inventoryApi.itemDetail(itemId as number),
    enabled: Boolean(itemId),
  });
}

export function useInventoryHistory(
  group: "" | "deliveries" | "counts" | "waste" | "moves" | "corrections" | "sales" | "undo",
  itemId: number | undefined,
) {
  return useInfiniteQuery({
    queryKey: ["inventory", "history", group, itemId],
    queryFn: ({ pageParam }) =>
      inventoryApi.movements({
        group: group || undefined,
        item: itemId,
        page: pageParam,
        page_size: 30,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

export function useInventoryReport(
  report: string,
  filters: Record<string, string | undefined>,
  page: number,
) {
  return useQuery({
    queryKey: ["inventory", "report", report, filters, page],
    queryFn: () => inventoryApi.report(report, { ...filters, page, page_size: 25 }),
    placeholderData: keepPreviousData,
  });
}

export function useInventoryImportSession(sessionId: number | undefined, hasSession: boolean) {
  return useQuery({
    queryKey: ["inventory", "import", sessionId],
    queryFn: () => inventoryApi.importSession(sessionId as number),
    enabled: Boolean(sessionId) && !hasSession,
  });
}

export function useInventoryImportSessions(canImport: boolean) {
  return useQuery({
    queryKey: ["inventory", "imports"],
    queryFn: inventoryApi.importSessions,
    enabled: canImport,
  });
}

export function useInventorySettings(enabled: boolean) {
  return useQuery({
    queryKey: ["inventory", "settings"],
    queryFn: inventoryApi.settings,
    enabled,
  });
}

export function useInventoryAudit(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["inventory", "audit"],
    queryFn: ({ pageParam }) => inventoryApi.audit({ page: pageParam, page_size: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled,
  });
}

// ── Reference data hooks ──────────────────────────────────────────────────────

export function useLocations() {
  const q = useQuery({
    queryKey: QK.refs("locations"),
    queryFn: inventoryApi.locations,
    staleTime: 300_000,
  });
  return { ...q, active: (q.data ?? []).filter((l) => l.is_active) };
}

export function useCategories() {
  const q = useQuery({
    queryKey: QK.refs("categories"),
    queryFn: inventoryApi.categories,
    staleTime: 300_000,
  });
  return { ...q, active: (q.data ?? []).filter((c) => c.is_active) };
}

export function useUnits() {
  return useQuery({ queryKey: QK.refs("units"), queryFn: inventoryApi.units, staleTime: 600_000 });
}

export function useSuppliers(enabled = true) {
  return useQuery({
    queryKey: QK.refs("suppliers"),
    queryFn: () => inventoryApi.suppliers(true),
    staleTime: 120_000,
    enabled,
  });
}
