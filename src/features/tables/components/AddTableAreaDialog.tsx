import { Loader2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { ErrorBlock, Field, inputCls } from "@/features/inventory/components/bits";
import { t, BulkFields } from "./BulkTableFields";
import type { Dispatch, SetStateAction } from "react";
import { suggestPrefix } from "./TablesAreasPresentation";

type AddTableAreaDialogProps = {
  addOpen: boolean;
  busy: boolean;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
  onSubmit: () => void;
  areaName: string;
  bulk: { count: string; prefix: string; start: string; seats: string };
  setAreaName: Dispatch<SetStateAction<string>>;
  prefixTouched: boolean;
  setBulk: Dispatch<
    SetStateAction<{ count: string; prefix: string; start: string; seats: string }>
  >;
  setPrefixTouched: Dispatch<SetStateAction<boolean>>;
  error: string;
};

export function AddTableAreaDialog({
  addOpen,
  busy,
  setAddOpen,
  onSubmit,
  areaName,
  bulk,
  setAreaName,
  prefixTouched,
  setBulk,
  setPrefixTouched,
  error,
}: AddTableAreaDialogProps) {
  return (
    <Dialog open={addOpen} onOpenChange={(v) => !busy && setAddOpen(v)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.addArea}</DialogTitle>
          <DialogDescription>{t.subtitle}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <Field label={t.areaName} htmlFor="area-name">
            <input
              id="area-name"
              autoFocus
              className={inputCls}
              maxLength={100}
              placeholder={t.areaNamePlaceholder}
              value={areaName}
              onChange={(e) => {
                setAreaName(e.target.value);
                if (!prefixTouched)
                  setBulk((b) => ({ ...b, prefix: suggestPrefix(e.target.value) }));
              }}
            />
          </Field>
          <BulkFields
            value={bulk}
            onChange={(v) => {
              if (v.prefix !== bulk.prefix) setPrefixTouched(true);
              setBulk(v);
            }}
          />
          {error && <ErrorBlock message={error} />}
          <Button type="submit" className="h-11 w-full" disabled={busy || !areaName.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t.createArea}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
