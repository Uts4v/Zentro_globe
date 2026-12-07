import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Field, errorMessage, inputCls } from "@/features/inventory/components/bits";
import { financeApi, type FinanceSettings } from "@/features/accounts/api/finance";
import { QK, todayIso } from "./shared";

export function OpeningDialog({
  settings,
  symbol,
  onClose,
}: {
  settings: FinanceSettings;
  symbol: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [cash, setCash] = useState(settings.opening_cash);
  const [bank, setBank] = useState(settings.opening_bank);
  const [date, setDate] = useState(settings.opening_date ?? "");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () =>
      financeApi.saveSettings({
        opening_cash: cash || "0",
        opening_bank: bank || "0",
        opening_date: date || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QK] });
      toast.success("Opening balances saved");
      onClose();
    },
    onError: (e) => setError(errorMessage(e, "Could not save.")),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Opening balances</DialogTitle>
          <DialogDescription>
            What you had when you started using Accounts. Balances are worked out from these.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (!save.isPending) save.mutate();
          }}
        >
          <Field label={`Cash in the drawer (${symbol})`} htmlFor="acc-open-cash">
            <input
              id="acc-open-cash"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label={`Money in the bank (${symbol})`} htmlFor="acc-open-bank">
            <input
              id="acc-open-bank"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={bank}
              onChange={(e) => setBank(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field
            label="Count from this day"
            optional
            htmlFor="acc-open-date"
            hint="Sales and payments before this day are left out of the balances. Leave empty to count everything."
          >
            <input
              id="acc-open-date"
              type="date"
              max={todayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputCls}
            />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-11 flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="h-11 flex-1" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
