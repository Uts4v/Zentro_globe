import { Armchair, Pencil, Plus, Trash2 } from "lucide-react";
import { type TableArea } from "@/features/team/api/team";
import { type MerchantTable } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import { t } from "./BulkTableFields";
import type { Dispatch, SetStateAction } from "react";
import { suggestPrefix } from "./TablesAreasPresentation";

type ActiveTableAreaProps = {
  current: TableArea;
  canManage: boolean;
  setBulk: Dispatch<
    SetStateAction<{ count: string; prefix: string; start: string; seats: string }>
  >;
  setError: Dispatch<SetStateAction<string>>;
  setAddTablesTo: Dispatch<SetStateAction<TableArea | null>>;
  setNewName: Dispatch<SetStateAction<string>>;
  setRenaming: Dispatch<SetStateAction<TableArea | null>>;
  setConfirm: Dispatch<
    SetStateAction<{
      kind: "newQr" | "deleteTable" | "toggleArea" | "deleteArea";
      table?: MerchantTable;
      area?: TableArea;
    } | null>
  >;
  sortedTables: MerchantTable[];
  openEdit: (table: MerchantTable) => void;
  setQrFor: Dispatch<SetStateAction<MerchantTable | null>>;
};

export function ActiveTableArea({
  current,
  canManage,
  setBulk,
  setError,
  setAddTablesTo,
  setNewName,
  setRenaming,
  setConfirm,
  sortedTables,
  openEdit,
  setQrFor,
}: ActiveTableAreaProps) {
  return (
    <section
      className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      aria-label={current.name}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-foreground">{current.name}</h2>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button
              className="h-11"
              onClick={() => {
                const numbers = current.tables.map((x) => Number(/(\d+)$/.exec(x.name)?.[1] ?? 0));
                const prefix =
                  /^(.*?)(\d+)$/.exec(current.tables[0]?.name ?? "")?.[1] ??
                  suggestPrefix(current.name);
                setBulk({
                  count: "",
                  prefix,
                  start: String(Math.max(0, ...numbers) + 1),
                  seats: String(current.tables[0]?.seats ?? 4),
                });
                setError("");
                setAddTablesTo(current);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> {t.addTables}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setNewName(current.name);
                setError("");
                setRenaming(current);
              }}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" /> {t.rename}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setConfirm({ kind: "toggleArea", area: current })}
            >
              {current.is_active ? t.turnOff : t.turnOn}
            </Button>
            {current.tables.length === 0 && (
              <Button
                variant="outline"
                className="h-11 text-danger"
                onClick={() => setConfirm({ kind: "deleteArea", area: current })}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> {t.removeArea}
              </Button>
            )}
          </div>
        )}
      </div>
      {sortedTables.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          {t.noTables}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {sortedTables.map((table) => (
            <li key={table.id}>
              <button
                type="button"
                onClick={() => (canManage ? openEdit(table) : setQrFor(table))}
                className={`flex min-h-[84px] w-full flex-col items-start justify-between rounded-2xl border p-3 text-left transition hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  table.is_active
                    ? "border-border bg-background"
                    : "border-dashed border-border bg-muted/50 opacity-70"
                }`}
              >
                <span className="text-lg font-semibold text-foreground">{table.name}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.seatsShort(table.seats)}
                  {!table.is_active && ` · ${t.off}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
