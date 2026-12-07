import { Plus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { type EntryKind, type FinanceSummary } from "@/features/accounts/api/finance";
import { Figure, Panel, fmtDay, money } from "./shared";

export function Line({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <p className="text-sm text-foreground">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <p className="numeric shrink-0 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

export function Overview({
  data,
  symbol,
  canManage,
  onRecord,
}: {
  data: FinanceSummary;
  symbol: string;
  canManage: boolean;
  onRecord: (kind: EntryKind) => void;
}) {
  const m = (v: string | number) => money(v, symbol);
  const days = data.daily.filter((d) => d.sales !== 0 || d.out !== 0).reverse();
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Total sales"
          value={m(data.sales.total)}
          hint={`${data.sales.orders} orders`}
        />
        <Figure label="Cash sales" value={m(data.sales.cash)} />
        <Figure label="Online sales" value={m(data.sales.online)} hint="Card, QR and wallet" />
        <Figure
          label="Left after costs"
          value={m(data.net)}
          tone={Number(data.net) >= 0 ? "in" : "out"}
          hint="Sales and other income, less refunds and everything paid out"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Cash in the drawer now" value={m(data.balances.cash)} />
        <Figure label="In the bank now" value={m(data.balances.bank)} />
        <Figure
          label="Owed to suppliers"
          value={m(data.owed.suppliers)}
          tone={Number(data.owed.suppliers) > 0 ? "out" : undefined}
        />
        <Figure
          label="Salaries still to pay"
          value={m(data.owed.salaries)}
          tone={Number(data.owed.salaries) > 0 ? "out" : undefined}
        />
      </div>

      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" onClick={() => onRecord("expense")}>
            <Plus className="mr-1.5 h-4 w-4" /> Add expense
          </Button>
          <Button variant="outline" className="h-11" onClick={() => onRecord("bank_deposit")}>
            Put cash in the bank
          </Button>
          <Button variant="outline" className="h-11" onClick={() => onRecord("other_income")}>
            Add other income
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Money in">
          <div className="divide-y divide-border">
            {data.sales.by_method.map((row) => (
              <Line key={row.key} label={`${row.label} sales`} value={m(row.amount)} />
            ))}
            {data.sales.by_method.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted-foreground">No sales in this period.</p>
            )}
            {Number(data.sales.on_account) > 0 && (
              <Line
                label="Of which on credit or prepaid"
                value={m(data.sales.on_account)}
                hint="Counted as sales, but no money was taken at the till"
              />
            )}
            <Line label="Other income" value={m(data.other_income)} />
          </div>
        </Panel>
        <Panel title="Money out">
          <div className="divide-y divide-border">
            <Line label="Expenses" value={m(data.money_out.expenses)} />
            <Line label="Supplier payments" value={m(data.money_out.supplier_payments)} />
            <Line label="Staff salaries" value={m(data.money_out.salaries)} />
            <Line label="Refunds" value={m(data.money_out.refunds)} />
            <Line label="Cash paid out at the POS" value={m(data.money_out.pos_payouts)} />
            <Line label="Total money out" value={m(data.money_out.total)} />
          </div>
        </Panel>
        <Panel title="Given away and collected for tax">
          <div className="divide-y divide-border">
            <Line label="Discounts given" value={m(data.discounts)} />
            <Line
              label="Free items given"
              value={m(data.free_items_value)}
              hint={`${data.free_items_count} item${data.free_items_count === 1 ? "" : "s"}`}
            />
            <Line
              label="Tax collected on sales"
              value={m(data.tax_collected)}
              hint="Included in total sales"
            />
          </div>
        </Panel>
        <Panel title="Bank transfers">
          <div className="divide-y divide-border">
            <Line label="Cash put in the bank" value={m(data.bank_deposits)} />
            <Line label="Cash taken from the bank" value={m(data.bank_withdrawals)} />
          </div>
        </Panel>
      </div>

      <Panel title="Day by day">
        {days.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">
            Nothing recorded in this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-104 text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    Day
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Sales
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Money out
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Left
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {days.map((d) => (
                  <tr key={d.date}>
                    <td className="px-4 py-2.5 text-foreground">{fmtDay(d.date)}</td>
                    <td className="numeric px-4 py-2.5 text-right">{m(d.sales)}</td>
                    <td className="numeric px-4 py-2.5 text-right">{m(d.out)}</td>
                    <td
                      className={`numeric px-4 py-2.5 text-right font-semibold ${d.sales - d.out < 0 ? "text-destructive" : "text-foreground"}`}
                    >
                      {m(d.sales - d.out)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <p className="text-xs text-muted-foreground">
        “Left after costs” is money in less money out for the period. It is not a full profit
        figure: the cost of stock used is counted when you pay the supplier, not when the item is
        sold.
      </p>
    </div>
  );
}
