import { useEffect, useMemo, useState } from "react";
import { usePosStore } from "../store";
import { formatCurrency } from "@/lib/currency";
import { buildTableOccupancy } from "../tables/table-occupancy";
import { useLiveTableStatuses } from "../tables/useLiveTableStatuses";
import { Armchair, Check, Circle, Search } from "lucide-react";

const ALL = "all";
const NO_AREA = "none";

/**
 * Tables, organised by dining area (Main Dining, Bar, Rooftop…).
 * An employee assigned to certain areas only sees those; the server enforces
 * the same rule when an order is created.
 */
export default function TableSelector() {
  const tables = usePosStore((s) => s.tables);
  const selectedTableId = usePosStore((s) => s.selectedTableId);
  const setSelectedTable = usePosStore((s) => s.setSelectedTable);
  const recentOrders = usePosStore((s) => s.recentOrders);
  const incomingOrders = usePosStore((s) => s.incomingOrders);
  const { statuses } = useLiveTableStatuses();
  const posSettings = usePosStore((s) => s.posSettings);
  const currentWorker = usePosStore((s) => s.currentWorker);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const [search, setSearch] = useState("");

  // AREA = where the employee works. No assigned areas means every area.
  const allowedAreas = currentWorker?.area_ids ?? null;
  const visibleTables = useMemo(
    () =>
      allowedAreas && allowedAreas.length > 0
        ? tables.filter((t) => t.area_id != null && allowedAreas.includes(t.area_id))
        : tables,
    [tables, allowedAreas],
  );

  const areas = useMemo(() => {
    const seen = new Map<string, string>();
    for (const t of visibleTables) {
      const key = t.area_id != null ? String(t.area_id) : NO_AREA;
      if (!seen.has(key)) seen.set(key, t.area_name || "Tables");
    }
    return [...seen.entries()].map(([key, name]) => ({ key, name }));
  }, [visibleTables]);

  const selectedTable = visibleTables.find((t) => t.id === selectedTableId);
  const [area, setArea] = useState<string>(ALL);
  // Open on the selected table's area, or the first area when there are several.
  useEffect(() => {
    if (areas.length <= 1) {
      setArea(ALL);
      return;
    }
    setArea((current) => {
      if (current !== ALL && areas.some((a) => a.key === current)) return current;
      if (selectedTable)
        return selectedTable.area_id != null ? String(selectedTable.area_id) : NO_AREA;
      return areas[0].key;
    });
  }, [areas, selectedTable]);

  // Live table status is authoritative; cached orders only fill the first
  // paint and customer names. A moved bill therefore updates immediately.
  const fallbackOrders = useMemo(
    () => [...recentOrders, ...incomingOrders],
    [recentOrders, incomingOrders],
  );
  const occupiedByTable = useMemo(
    () => buildTableOccupancy(statuses, fallbackOrders),
    [statuses, fallbackOrders],
  );

  const q = search.trim().toLowerCase();
  const shown = visibleTables.filter((t) => {
    if (q) return t.name.toLowerCase().includes(q) || String(t.table_number).includes(q);
    if (area === ALL) return true;
    return (t.area_id != null ? String(t.area_id) : NO_AREA) === area;
  });

  return (
    <div className="rounded-xl border border-border bg-muted/25 px-2.5 pb-2.5">
      <div className="flex min-h-[44px] items-center gap-2">
        <Armchair className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Tables
        </span>
        {selectedTable && (
          <span className="truncate rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
            {selectedTable.name}
          </span>
        )}
        {selectedTableId && (
          <button
            type="button"
            onClick={() => setSelectedTable(null)}
            aria-label="Clear selected table"
            className="ml-auto min-h-[44px] px-2 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      {/* Area chips */}
      {areas.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Area"
          className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1"
        >
          {areas.map((a) => {
            const active = a.key === area && !q;
            return (
              <button
                key={a.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setSearch("");
                  setArea(a.key);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-lg border px-3 text-sm font-bold transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/50"
                }`}
              >
                {a.name}
              </button>
            );
          })}
        </div>
      )}

      {visibleTables.length > 12 && (
        <div className="relative mb-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search table"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search table…"
            className="min-h-[44px] w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-border py-6 text-center text-sm text-muted-foreground">
          {visibleTables.length === 0 ? "No tables to show." : "No tables found."}
        </p>
      ) : (
        // Columns follow the width of the panel the picker sits in (wide cart on
        // desktop, narrow drawer on tablets/phones), never the screen width, so a
        // tile is always wide enough to read the table name.
        <div className="grid max-h-48 grid-cols-[repeat(auto-fill,minmax(min(100%,6.5rem),1fr))] gap-1.5 overflow-y-auto pr-0.5">
          {shown.map((t) => {
            const selected = selectedTableId === t.id;
            const info = occupiedByTable.get(t.id);
            const occupied = Boolean(info);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedTable(selected ? null : t.id)}
                className={`relative flex min-h-[70px] min-w-0 flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-all active:scale-[0.97] ${
                  selected
                    ? "border-primary bg-primary/10"
                    : occupied
                      ? "border-warning/35 bg-warning/10 hover:border-warning/70"
                      : "border-border bg-card hover:border-primary/50"
                }`}
              >
                {selected ? (
                  <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-primary">
                    <Check
                      className="h-3 w-3 text-primary-foreground"
                      strokeWidth={3.5}
                      aria-hidden="true"
                    />
                  </span>
                ) : occupied ? (
                  <Circle
                    className="absolute right-2 top-2 h-2.5 w-2.5 fill-warning text-warning"
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={`w-full [overflow-wrap:anywhere] pr-4 text-sm font-bold leading-tight ${selected ? "text-primary" : "text-foreground"}`}
                >
                  {t.name || `Table ${t.table_number}`}
                </span>
                <span className="w-full truncate text-xs font-semibold text-foreground">
                  {occupied ? "Occupied" : "Available"}
                </span>
                {info?.customer && (
                  <span
                    className="w-full truncate text-xs text-muted-foreground"
                    title={info.customer}
                  >
                    {info.customer}
                  </span>
                )}
                <span className="numeric [overflow-wrap:anywhere] text-xs text-muted-foreground">
                  {occupied && info?.amount != null ? (
                    <span className="font-bold text-foreground">
                      {formatCurrency(info.amount, currencySymbol)}
                    </span>
                  ) : t.seats ? (
                    `${t.seats} seats`
                  ) : (
                    ""
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
