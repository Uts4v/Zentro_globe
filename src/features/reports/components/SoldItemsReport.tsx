import type { SalesReportResponse } from "../api/reports";
import { CategoryBreakdownChart } from "@/shared/components/charts/index";
import { fmt } from "./FiscalReportTab";

type SoldItemsReportProps = {
  salesData: SalesReportResponse;
  sym: string;
};

export function SoldItemsReport({ salesData, sym }: SoldItemsReportProps) {
  return (
    <div className="space-y-6">
      {/* Items table */}
      <section className="glass-strong rounded-3xl p-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Item Analytics
        </p>
        <h3 className="font-display mt-1 text-2xl text-foreground">Items Sold</h3>
        {salesData.top_items.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No item data yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    #
                  </th>
                  <th className="pb-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    Item
                  </th>
                  <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    Qty Sold
                  </th>
                  <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    Revenue
                  </th>
                  <th className="pb-3 text-right text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    Orders
                  </th>
                </tr>
              </thead>
              <tbody>
                {salesData.top_items.map((item, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-3 font-medium text-foreground">{item.name}</td>
                    <td className="py-3 text-right text-muted-foreground">{item.quantity_sold}</td>
                    <td className="numeric py-3 text-right font-medium text-foreground">
                      {fmt(item.revenue, sym)}
                    </td>
                    <td className="py-3 text-right text-muted-foreground">{item.order_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Categories */}
      {salesData.categories.length > 0 && (
        <section className="glass-strong rounded-3xl p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Categories
          </p>
          <h3 className="font-display mt-1 text-2xl text-foreground">Revenue by Category</h3>
          <div className="mt-4">
            <CategoryBreakdownChart categories={salesData.categories} currencySymbol={sym} />
          </div>
        </section>
      )}
    </div>
  );
}
