import { Loader2, QrCode, RefreshCw, Trash2 } from "lucide-react";
import { type TableArea } from "@/features/team/api/team";
import { type MerchantTable } from "@/shared/types/api.types";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { ErrorBlock, Field, inputCls } from "@/features/inventory/components/bits";
import { t } from "./BulkTableFields";
import type { Dispatch, SetStateAction } from "react";

type EditTableDialogProps = {
  editing: MerchantTable | null;
  busy: boolean;
  setEditing: Dispatch<SetStateAction<MerchantTable | null>>;
  onSubmit: () => void;
  draft: { name: string; area: number; seats: string; is_active: boolean };
  setDraft: Dispatch<
    SetStateAction<{ name: string; area: number; seats: string; is_active: boolean }>
  >;
  activeAreas: TableArea[];
  areas: TableArea[];
  setQrFor: Dispatch<SetStateAction<MerchantTable | null>>;
  setConfirm: Dispatch<
    SetStateAction<{
      kind: "newQr" | "deleteTable" | "toggleArea" | "deleteArea";
      table?: MerchantTable;
      area?: TableArea;
    } | null>
  >;
  error: string;
};

export function EditTableDialog({
  editing,
  busy,
  setEditing,
  onSubmit,
  draft,
  setDraft,
  activeAreas,
  areas,
  setQrFor,
  setConfirm,
  error,
}: EditTableDialogProps) {
  return (
    <Dialog open={Boolean(editing)} onOpenChange={(v) => !busy && !v && setEditing(null)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.editTable}</DialogTitle>
        </DialogHeader>
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <Field label={t.tableName} htmlFor="table-name">
              <input
                id="table-name"
                className={inputCls}
                maxLength={100}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label={t.area} htmlFor="table-area">
              <select
                id="table-area"
                className={inputCls}
                value={draft.area || ""}
                onChange={(e) => setDraft({ ...draft, area: Number(e.target.value) })}
              >
                <option value="" disabled>
                  Choose…
                </option>
                {(activeAreas.some((a) => a.id === draft.area) ? activeAreas : areas).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t.seatsOne} htmlFor="table-seats">
              <input
                id="table-seats"
                inputMode="numeric"
                className={inputCls}
                value={draft.seats}
                onChange={(e) =>
                  setDraft({ ...draft, seats: e.target.value.replace(/\D/g, "").slice(0, 3) })
                }
              />
            </Field>
            <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-border px-3">
              <span className="text-sm font-medium text-foreground">{t.available}</span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={draft.is_active}
                onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
              />
            </label>
            <div>
              <p className="mb-1.5 text-sm font-medium text-foreground">{t.qr}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setQrFor(editing)}
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" /> {t.viewQr}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 text-muted-foreground"
                  onClick={() => setConfirm({ kind: "newQr", table: editing })}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> {t.newQr}
                </Button>
              </div>
            </div>
            {error && <ErrorBlock message={error} />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                className="h-11 text-danger"
                onClick={() => setConfirm({ kind: "deleteTable", table: editing })}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> {t.deleteTable}
              </Button>
              <Button
                type="submit"
                className="h-11 sm:min-w-32"
                disabled={busy || !draft.name.trim()}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {t.save}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
