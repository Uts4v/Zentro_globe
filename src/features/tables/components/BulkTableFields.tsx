import { Field, inputCls } from "@/features/inventory/components/bits";

export const t = {
  title: "Tables & Areas",
  subtitle: "Organize your tables by area.",
  addArea: "Add Area",
  manage: "Manage",
  tables: (n: number) => `${n} table${n === 1 ? "" : "s"}`,
  off: "Turned off",
  areaName: "Area name",
  areaNamePlaceholder: "e.g. Bar",
  howMany: "How many tables?",
  prefix: "Table prefix",
  prefixHint: "Tables are named with this, like B1, B2…",
  start: "Starting number",
  seats: "Seats per table",
  preview: "Preview",
  createArea: "Create Area",
  addTables: "Add Tables",
  rename: "Rename Area",
  turnOff: "Turn Off Area",
  turnOn: "Turn On Area",
  removeArea: "Delete Area",
  editTable: "Edit Table",
  tableName: "Table name",
  area: "Area",
  seatsOne: "Seats",
  available: "Available",
  qr: "QR Code",
  viewQr: "View QR",
  downloadQr: "Download QR",
  printQr: "Print QR",
  newQr: "Make a new QR code",
  newQrConfirm: "Make a new QR code?",
  newQrBody:
    "The printed QR code for this table will stop working. Moving or renaming a table never needs this.",
  deleteTable: "Delete Table",
  deleteTableBody: "Tables with past orders are hidden, not deleted, so history stays correct.",
  save: "Save",
  noAreas: "No areas yet.",
  noAreasHint: "Add your first area, like Main Dining or Bar, and its tables.",
  noTables: "No tables in this area yet.",
  qrOrdering: "Customers can order from the table QR",
  qrOrderingHint: "Scanning a table's QR opens your menu for that table.",
  seatsShort: (n: number) => `${n} seat${n === 1 ? "" : "s"}`,
  unassigned: "Tables without an area",
};

function previewNames(prefix: string, count: number, start: number) {
  const n = Math.min(Math.max(count, 0), 200);
  const names = Array.from({ length: Math.min(n, 12) }, (_, i) => `${prefix}${start + i}`);
  return { names, more: Math.max(n - names.length, 0) };
}

export function BulkFields({
  value,
  onChange,
}: {
  value: { count: string; prefix: string; start: string; seats: string };
  onChange: (v: { count: string; prefix: string; start: string; seats: string }) => void;
}) {
  const set = (k: keyof typeof value, v: string) => onChange({ ...value, [k]: v });
  const { names, more } = previewNames(
    value.prefix,
    Number(value.count) || 0,
    Number(value.start) || 1,
  );
  const num = (v: string) => v.replace(/\D/g, "").slice(0, 4);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.howMany} htmlFor="bulk-count">
          <input
            id="bulk-count"
            inputMode="numeric"
            className={inputCls}
            value={value.count}
            onChange={(e) => set("count", num(e.target.value))}
          />
        </Field>
        <Field label={t.prefix} htmlFor="bulk-prefix" hint={t.prefixHint}>
          <input
            id="bulk-prefix"
            className={inputCls}
            maxLength={20}
            value={value.prefix}
            onChange={(e) => set("prefix", e.target.value)}
          />
        </Field>
        <Field label={t.start} htmlFor="bulk-start">
          <input
            id="bulk-start"
            inputMode="numeric"
            className={inputCls}
            value={value.start}
            onChange={(e) => set("start", num(e.target.value))}
          />
        </Field>
        <Field label={t.seats} htmlFor="bulk-seats">
          <input
            id="bulk-seats"
            inputMode="numeric"
            className={inputCls}
            value={value.seats}
            onChange={(e) => set("seats", num(e.target.value))}
          />
        </Field>
      </div>
      {names.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm font-medium text-foreground">{t.preview}</p>
          <div className="flex flex-wrap gap-1.5">
            {names.map((n) => (
              <span
                key={n}
                className="rounded-lg border border-border bg-muted px-2.5 py-1 text-sm font-semibold text-foreground"
              >
                {n}
              </span>
            ))}
            {more > 0 && (
              <span className="px-1 py-1 text-sm text-muted-foreground">+{more} more</span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
