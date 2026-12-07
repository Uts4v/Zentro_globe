// Tables & Areas: organise tables by where customers sit.
// The QR belongs to the table — renaming or moving never changes it.
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { Download, Loader2, MapPin, Plus, Printer } from "lucide-react";
import { areaApi, type TableArea } from "@/features/team/api/team";
import { merchantApi } from "@/features/merchant-management/api/merchants";
import { tableApi } from "@/features/tables/api/tables";
import { type MerchantTable } from "@/shared/types/api.types";
import { useAuth } from "@/shared/lib/auth";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  Field,
  ListSkeleton,
  errorMessage,
  inputCls,
} from "@/features/inventory/components/bits";
import { useAccess } from "@/features/team/access";
import { useTableAreas, useTableMerchantProfile } from "../hooks/useTables";
import { t, BulkFields } from "../components/BulkTableFields";
import { ActiveTableArea } from "../components/ActiveTableArea";
import { AddTableAreaDialog } from "../components/AddTableAreaDialog";
import { EditTableDialog } from "../components/EditTableDialog";
import { emptyBulk, toBulk } from "../components/TablesAreasPresentation";

export function TablesAreasPage() {
  const qc = useQueryClient();
  const { merchantProfile } = useAuth();
  const { can } = useAccess();
  const canManage = can("tables.manage");
  const canSettings = can("settings.manage");
  const data = useTableAreas();
  const profile = useTableMerchantProfile();
  const refresh = () => qc.invalidateQueries({ queryKey: ["tables"] });

  const [openArea, setOpenArea] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [areaName, setAreaName] = useState("");
  const [bulk, setBulk] = useState(emptyBulk);
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [addTablesTo, setAddTablesTo] = useState<TableArea | null>(null);
  const [renaming, setRenaming] = useState<TableArea | null>(null);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<MerchantTable | null>(null);
  const [draft, setDraft] = useState({ name: "", area: 0, seats: "4", is_active: true });
  const [qrFor, setQrFor] = useState<MerchantTable | null>(null);
  const [confirm, setConfirm] = useState<null | {
    kind: "newQr" | "deleteTable" | "toggleArea" | "deleteArea";
    table?: MerchantTable;
    area?: TableArea;
  }>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const areas = data.data?.areas ?? [];
  const activeAreas = areas.filter((a) => a.is_active);
  const current = areas.find((a) => a.id === openArea) ?? null;
  const slug = profile.data?.slug ?? merchantProfile?.slug ?? "";
  const businessName = profile.data?.business_name ?? merchantProfile?.business_name ?? "";
  const qrUrl = (table: MerchantTable) =>
    `${window.location.origin}/m/${slug}/table/${table.public_token}`;

  async function run(fn: () => Promise<unknown>, done?: () => void) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
      done?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function createArea() {
    void run(async () => {
      const created = await areaApi.create(areaName.trim(), toBulk(bulk));
      toast.success(`${created.name} created with ${t.tables(created.table_count)}.`);
      setOpenArea(created.id);
    }, () => setAddOpen(false));
  }

  function saveTable() {
    if (!editing) return;
    void run(async () => {
      await tableApi.update(editing.id, {
        name: draft.name.trim(),
        area: draft.area || undefined,
        seats: Number(draft.seats) || 1,
        is_active: draft.is_active,
      } as Partial<MerchantTable>);
      toast.success(`${draft.name.trim()} saved.`);
    }, () => setEditing(null));
  }

  function openEdit(table: MerchantTable) {
    setError("");
    setEditing(table);
    setDraft({
      name: table.name,
      area: table.area ?? 0,
      seats: String(table.seats),
      is_active: table.is_active,
    });
  }

  function downloadQr(table: MerchantTable) {
    const svg = document.getElementById("table-qr-svg")?.querySelector("svg");
    if (!svg) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 500;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 400, 500);
      ctx.fillStyle = "#000000";
      ctx.textAlign = "center";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText(businessName, 200, 35);
      ctx.font = "16px sans-serif";
      ctx.fillText(table.name, 200, 60);
      ctx.drawImage(img, 60, 80, 280, 280);
      ctx.font = "12px sans-serif";
      ctx.fillStyle = "#666666";
      ctx.fillText("Scan to view menu and order", 200, 400);
      ctx.fillText("Powered by Zentro", 200, 430);
      const link = document.createElement("a");
      link.download = `${table.name.replace(/\s+/g, "-").toLowerCase()}-qr.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(new XMLSerializer().serializeToString(svg));
  }

  const sortedTables = useMemo(
    () => (current ? [...current.tables].sort((a, b) => a.table_number - b.table_number) : []),
    [current],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">{t.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        {canManage && (
          <Button
            className="h-11"
            onClick={() => {
              setAreaName("");
              setBulk(emptyBulk);
              setPrefixTouched(false);
              setError("");
              setAddOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> {t.addArea}
          </Button>
        )}
      </div>

      {canSettings && profile.data && (
        <div className="flex items-center justify-between gap-6 rounded-2xl border border-border bg-card px-4 py-3">
          <div>
            <p id="qr-ordering" className="font-semibold text-foreground">
              {t.qrOrdering}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{t.qrOrderingHint}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.data.table_ordering_enabled}
            aria-labelledby="qr-ordering"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await merchantApi.update({
                  table_ordering_enabled: !profile.data!.table_ordering_enabled,
                });
                await qc.invalidateQueries({ queryKey: ["merchant", "me"] });
              })
            }
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              profile.data.table_ordering_enabled ? "bg-primary" : "bg-muted-foreground/30"
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                profile.data.table_ordering_enabled ? "translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      )}

      {error && !addOpen && !editing && !addTablesTo && !renaming && <ErrorBlock message={error} />}

      {data.isLoading ? (
        <ListSkeleton rows={3} />
      ) : data.isError ? (
        <ErrorBlock message={errorMessage(data.error)} onRetry={() => data.refetch()} />
      ) : areas.length === 0 ? (
        <EmptyState icon={MapPin} title={t.noAreas} body={t.noAreasHint} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {areas.map((area) => (
            <div
              key={area.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
                area.id === openArea ? "border-primary bg-primary/5" : "border-border bg-card"
              } ${area.is_active ? "" : "opacity-70"}`}
            >
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-foreground">{area.name}</p>
                <p className="text-sm text-muted-foreground">
                  {t.tables(area.table_count)}
                  {!area.is_active && ` · ${t.off}`}
                </p>
              </div>
              <Button
                variant={area.id === openArea ? "default" : "outline"}
                className="h-11"
                onClick={() => setOpenArea(area.id === openArea ? null : area.id)}
              >
                {t.manage}
              </Button>
            </div>
          ))}
        </div>
      )}

      {current && (
        <ActiveTableArea
          current={current}
          canManage={canManage}
          setBulk={setBulk}
          setError={setError}
          setAddTablesTo={setAddTablesTo}
          setNewName={setNewName}
          setRenaming={setRenaming}
          setConfirm={setConfirm}
          sortedTables={sortedTables}
          openEdit={openEdit}
          setQrFor={setQrFor}
        />
      )}

      {(data.data?.unassigned.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">{t.unassigned}</h2>
          <div className="flex flex-wrap gap-2">
            {data.data?.unassigned.map((table) => (
              <Button
                key={table.id}
                variant="outline"
                className="h-11"
                onClick={() => openEdit(table)}
              >
                {table.name}
              </Button>
            ))}
          </div>
        </section>
      )}

      {/* Add area */}
      <AddTableAreaDialog
        addOpen={addOpen}
        busy={busy}
        setAddOpen={setAddOpen}
        onSubmit={createArea}
        areaName={areaName}
        bulk={bulk}
        setAreaName={setAreaName}
        prefixTouched={prefixTouched}
        setBulk={setBulk}
        setPrefixTouched={setPrefixTouched}
        error={error}
      />

      {/* Add more tables */}
      <Dialog open={Boolean(addTablesTo)} onOpenChange={(v) => !busy && !v && setAddTablesTo(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t.addTables} · {addTablesTo?.name}
            </DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!addTablesTo) return;
              run(
                async () => {
                  const made = await areaApi.addTables(addTablesTo.id, toBulk(bulk));
                  toast.success(`${t.tables(made.length)} added to ${addTablesTo.name}.`);
                },
                () => setAddTablesTo(null),
              );
            }}
          >
            <BulkFields value={bulk} onChange={setBulk} />
            {error && <ErrorBlock message={error} />}
            <Button type="submit" className="h-11 w-full" disabled={busy || !Number(bulk.count)}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {t.addTables}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename area */}
      <Dialog open={Boolean(renaming)} onOpenChange={(v) => !busy && !v && setRenaming(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.rename}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!renaming) return;
              run(
                () => areaApi.update(renaming.id, { name: newName.trim() }),
                () => setRenaming(null),
              );
            }}
          >
            <Field label={t.areaName} htmlFor="rename-area">
              <input
                id="rename-area"
                autoFocus
                className={inputCls}
                maxLength={100}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </Field>
            {error && <ErrorBlock message={error} />}
            <Button type="submit" className="h-11 w-full" disabled={busy || !newName.trim()}>
              {t.save}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit table */}
      <EditTableDialog
        editing={editing}
        busy={busy}
        setEditing={setEditing}
        onSubmit={saveTable}
        draft={draft}
        setDraft={setDraft}
        activeAreas={activeAreas}
        areas={areas}
        setQrFor={setQrFor}
        setConfirm={setConfirm}
        error={error}
      />

      {/* QR */}
      <Dialog open={Boolean(qrFor)} onOpenChange={(v) => !v && setQrFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{qrFor?.name}</DialogTitle>
            <DialogDescription>{businessName}</DialogDescription>
          </DialogHeader>
          {qrFor && (
            <div className="space-y-4 text-center">
              <div id="table-qr-svg" className="mx-auto inline-block rounded-2xl bg-white p-4">
                <QRCodeSVG value={qrUrl(qrFor)} size={220} />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button className="h-11" onClick={() => downloadQr(qrFor)}>
                  <Download className="h-4 w-4" aria-hidden="true" /> {t.downloadQr}
                </Button>
                <Button variant="outline" className="h-11" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden="true" /> {t.printQr}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm?.kind === "newQr"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={t.newQrConfirm}
        danger
        busy={busy}
        confirmLabel={t.newQr}
        body={<p>{t.newQrBody}</p>}
        onConfirm={() =>
          run(
            async () => {
              if (confirm?.table) setEditing(await tableApi.regenerateQR(confirm.table.id));
            },
            () => setConfirm(null),
          )
        }
      />
      <ConfirmDialog
        open={confirm?.kind === "deleteTable"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`${t.deleteTable}: ${confirm?.table?.name ?? ""}?`}
        danger
        busy={busy}
        confirmLabel={t.deleteTable}
        body={<p>{t.deleteTableBody}</p>}
        onConfirm={() =>
          run(
            async () => {
              if (confirm?.table) await tableApi.delete(confirm.table.id);
            },
            () => {
              setConfirm(null);
              setEditing(null);
            },
          ).finally(() => setConfirm(null))
        }
      />
      <ConfirmDialog
        open={confirm?.kind === "toggleArea"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`${confirm?.area?.is_active ? t.turnOff : t.turnOn}: ${confirm?.area?.name ?? ""}?`}
        busy={busy}
        confirmLabel={confirm?.area?.is_active ? t.turnOff : t.turnOn}
        onConfirm={() =>
          run(async () => {
            if (confirm?.area)
              await areaApi.update(confirm.area.id, { is_active: !confirm.area.is_active });
          }).finally(() => setConfirm(null))
        }
      />
      <ConfirmDialog
        open={confirm?.kind === "deleteArea"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`${t.removeArea}: ${confirm?.area?.name ?? ""}?`}
        danger
        busy={busy}
        confirmLabel={t.removeArea}
        onConfirm={() =>
          run(
            async () => {
              if (confirm?.area) await areaApi.remove(confirm.area.id);
            },
            () => setOpenArea(null),
          ).finally(() => setConfirm(null))
        }
      />
    </div>
  );
}
