import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, ReceiptText } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  EmptyState,
  ErrorBlock,
  ListSkeleton,
  errorMessage,
} from "@/features/inventory/components/bits";
import { type EntryKind, type Period } from "@/features/accounts/api/finance";
import { Figure, Panel, VoidDialog, fmtDay, money } from "./shared";
import { useFinanceBook, useFinanceOnline, useFinanceExpenses } from "../hooks/useFinanceQueries";
import { Line } from "./AccountOverview";

export function BookTab({
  account,
  period,
  symbol,
  canManage,
  onRecord,
}: {
  account: "cash" | "bank";
  period: Period;
  symbol: string;
  canManage: boolean;
  onRecord: (kind: EntryKind) => void;
}) {
  const book = useFinanceBook(account, period);
  const [voiding, setVoiding] = useState<{ id: number; label: string } | null>(null);
  const m = (v: string | number) => money(v, symbol);

  if (book.isLoading) return <ListSkeleton rows={5} />;
  if (book.isError || !book.data) {
    return (
      <ErrorBlock
        message={errorMessage(book.error, "Could not load this.")}
        onRetry={() => book.refetch()}
      />
    );
  }
  const b = book.data;
  const isCash = account === "cash";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="At the start"
          value={m(b.opening_balance)}
          hint={`Before ${fmtDay(b.date_from)}`}
        />
        <Figure label="Money in" value={m(b.money_in)} tone="in" />
        <Figure label="Money out" value={m(b.money_out)} tone="out" />
        <Figure
          label={isCash ? "Cash balance" : "Bank balance"}
          value={m(b.closing_balance)}
          hint={`At the end of ${fmtDay(b.date_to)}`}
        />
      </div>

      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-11"
            onClick={() => onRecord(isCash ? "bank_deposit" : "bank_withdrawal")}
          >
            {isCash ? "Put cash in the bank" : "Take cash from the bank"}
          </Button>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => onRecord(isCash ? "bank_withdrawal" : "bank_deposit")}
          >
            {isCash ? "Take cash from the bank" : "Put cash in the bank"}
          </Button>
          <Button variant="outline" className="h-11" onClick={() => onRecord("expense")}>
            Add expense
          </Button>
          <Button variant="outline" className="h-11" onClick={() => onRecord("other_income")}>
            Add other income
          </Button>
        </div>
      )}

      <Panel title={isCash ? "Cash received and paid" : "Bank transactions"}>
        {b.rows.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">Nothing in this period.</p>
        ) : (
          <ul className="divide-y divide-border">
            {b.rows.map((row, i) => {
              const incoming = Number(row.money_in) > 0;
              return (
                <li
                  key={`${row.date}-${row.label}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${incoming ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}
                      aria-hidden="true"
                    >
                      {incoming ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{row.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {fmtDay(row.date)}
                        {row.detail ? ` · ${row.detail}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`numeric text-sm font-semibold ${incoming ? "text-success" : "text-destructive"}`}
                    >
                      {incoming ? `+ ${m(row.money_in)}` : `- ${m(row.money_out)}`}
                    </span>
                    {canManage && row.entry_id !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          setVoiding({
                            id: row.entry_id as number,
                            label: `${row.label} on ${fmtDay(row.date)}`,
                          })
                        }
                        className="min-h-[40px] rounded-lg px-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <p className="text-xs text-muted-foreground">
        {isCash
          ? "Cash sales come from POS payments (less change given). POS pay-ins, pay-outs and cash drops are included."
          : "Card, QR and wallet payments are counted as money in the bank. Cash drops at the POS and cash you put in the bank are added."}
      </p>
      {voiding && (
        <VoidDialog entryId={voiding.id} label={voiding.label} onClose={() => setVoiding(null)} />
      )}
    </div>
  );
}

export function OnlineTab({ period, symbol }: { period: Period; symbol: string }) {
  const q = useFinanceOnline(period);
  const m = (v: string | number) => money(v, symbol);
  if (q.isLoading) return <ListSkeleton rows={5} />;
  if (q.isError || !q.data) {
    return (
      <ErrorBlock
        message={errorMessage(q.error, "Could not load online payments.")}
        onRetry={() => q.refetch()}
      />
    );
  }
  const d = q.data;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Figure label="Received online" value={m(d.received)} tone="in" />
        <Figure label="Refunded" value={m(d.refunded)} />
        <Figure label="Online total" value={m(d.net)} />
      </div>
      {d.by_method.length > 0 && (
        <Panel title="By payment method">
          <div className="divide-y divide-border">
            {d.by_method.map((row) => (
              <Line
                key={row.key}
                label={row.label}
                value={m(row.received)}
                hint={`${row.count} payment${row.count === 1 ? "" : "s"}`}
              />
            ))}
          </div>
        </Panel>
      )}
      <Panel title="Online transactions">
        {d.rows.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">
            No online payments in this period.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {d.rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {row.method_label}
                    {row.is_refund ? " · Refund" : ""}
                    {row.order_id ? ` · Order #${row.order_id}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(row.datetime).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                    {row.reference ? ` · Ref ${row.reference}` : ""}
                    {row.worker ? ` · ${row.worker}` : ""}
                  </p>
                </div>
                <span
                  className={`numeric text-sm font-semibold ${row.is_refund ? "text-destructive" : "text-foreground"}`}
                >
                  {m(row.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {d.truncated && (
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            Showing the newest {d.rows.length} of {d.total_rows}. Choose a shorter period to see the
            rest.
          </p>
        )}
      </Panel>
    </div>
  );
}

export function ExpensesTab({
  period,
  symbol,
  canManage,
  onRecord,
}: {
  period: Period;
  symbol: string;
  canManage: boolean;
  onRecord: (kind: EntryKind) => void;
}) {
  const [showCancelled, setShowCancelled] = useState(false);
  const q = useFinanceExpenses(period, showCancelled);
  const [voiding, setVoiding] = useState<{ id: number; label: string } | null>(null);
  const m = (v: string | number) => money(v, symbol);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={showCancelled}
            onChange={(e) => setShowCancelled(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-ink"
          />
          Show cancelled records
        </label>
        {canManage && (
          <div className="flex gap-2">
            <Button className="h-11" onClick={() => onRecord("expense")}>
              <Plus className="mr-1.5 h-4 w-4" /> Add expense
            </Button>
            <Button variant="outline" className="h-11" onClick={() => onRecord("other_income")}>
              Add other income
            </Button>
          </div>
        )}
      </div>
      {q.isLoading && <ListSkeleton rows={4} />}
      {q.isError && (
        <ErrorBlock
          message={errorMessage(q.error, "Could not load expenses.")}
          onRetry={() => q.refetch()}
        />
      )}
      {q.data &&
        (q.data.rows.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No expenses in this period"
            body="Add rent, bills and other spending so your accounts show the full picture."
          />
        ) : (
          <Panel title="Expenses and other income">
            <ul className="divide-y divide-border">
              {q.data.rows.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${e.is_void ? "text-muted-foreground line-through" : "text-foreground"}`}
                    >
                      {e.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        fmtDay(e.date),
                        e.payment_method_label,
                        e.reference,
                        e.note,
                        e.created_by && `by ${e.created_by}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {e.is_void && ` · Cancelled by ${e.voided_by}: ${e.void_reason}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`numeric text-sm font-semibold ${e.is_void ? "text-muted-foreground line-through" : e.kind === "other_income" ? "text-success" : "text-foreground"}`}
                    >
                      {e.kind === "other_income" ? "+ " : ""}
                      {m(e.amount)}
                    </span>
                    {canManage && !e.is_void && (
                      <button
                        type="button"
                        onClick={() =>
                          setVoiding({ id: e.id, label: `${e.label} of ${m(e.amount)}` })
                        }
                        className="min-h-[40px] rounded-lg px-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      {voiding && (
        <VoidDialog entryId={voiding.id} label={voiding.label} onClose={() => setVoiding(null)} />
      )}
    </div>
  );
}
