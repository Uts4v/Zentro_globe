import { Loader2, AlertCircle, Utensils, ShoppingBag, Truck } from "lucide-react";
import type { OrderPreview } from "@/shared/types/api.types";
import type { TableOrderContext, FulfillmentType } from "@/shared/lib/store";

type CartCheckoutSummaryProps = {
  fulfillmentType: FulfillmentType;
  activeTable: TableOrderContext | null;
  previewing: boolean;
  money: (amount: number | string) => string;
  subtotal: number;
  preview: OrderPreview | null;
  taxValue: number;
  total: number;
  points: number;
  error: string;
  handlePlaceOrder: () => Promise<void>;
  placing: boolean;
};

export function CartCheckoutSummary({
  fulfillmentType,
  activeTable,
  previewing,
  money,
  subtotal,
  preview,
  taxValue,
  total,
  points,
  error,
  handlePlaceOrder,
  placing,
}: CartCheckoutSummaryProps) {
  return (
    <div className="mt-8 px-5">
      <section aria-label="Order summary" className="glass-strong rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2">
          {fulfillmentType === "dine_in" && activeTable && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-medium text-blue-700">
              <Utensils className="size-3 shrink-0" aria-hidden="true" /> {activeTable.tableName}
            </span>
          )}
          {fulfillmentType === "pickup" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-[10px] font-medium text-green-700">
              <ShoppingBag className="size-3" aria-hidden="true" /> Pickup
            </span>
          )}
          {fulfillmentType === "delivery" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-medium text-orange-700">
              <Truck className="size-3" aria-hidden="true" /> Delivery
            </span>
          )}
          {previewing && (
            <span role="status" className="ml-auto">
              <Loader2
                className="size-3.5 text-muted-foreground motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span className="sr-only">Updating order summary</span>
            </span>
          )}
        </div>
        <dl>
          <Row label="Subtotal" value={money(subtotal)} />
          {preview && Number(preview.discount_amount ?? 0) > 0 && (
            <Row label="Discount" value={`−${money(preview.discount_amount ?? 0)}`} />
          )}
          {preview?.charges
            ?.filter((charge) => Number(charge.amount) > 0)
            .map((charge) => (
              <Row key={charge.kind} label={charge.label} value={money(charge.amount)} />
            ))}
          {preview &&
            taxValue > 0 &&
            (preview.tax_breakdown.length > 0 ? (
              preview.tax_breakdown.map((tax) => (
                <Row
                  key={tax.name}
                  label={`${tax.name || "Tax"} (${tax.rate}%)${preview.prices_include_tax ? " incl." : ""}`}
                  value={money(tax.amount)}
                />
              ))
            ) : (
              <Row label="Tax" value={money(taxValue)} />
            ))}
          <Row label={preview ? "Total" : "Estimated total"} value={money(total)} bold />
        </dl>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-ember-soft px-4 py-3">
          <span className="text-xs text-foreground">You&apos;ll earn</span>
          <span className="font-display text-lg text-ember">+{points} pts</span>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" /> {error}
          </div>
        )}
        <button
          type="button"
          onClick={handlePlaceOrder}
          disabled={placing || !!error}
          className="shadow-ember mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink-contrast text-base font-medium text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {placing ? (
            <>
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Placing
              order…
            </>
          ) : (
            `Place order · ${money(total)}`
          )}
        </button>
      </section>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-2 py-1 ${bold ? "mt-3 border-t border-border pt-3" : ""}`}
    >
      <dt className={`text-sm ${bold ? "font-medium text-foreground" : "text-muted-foreground"}`}>
        {label}
      </dt>
      <dd
        className={`numeric shrink-0 text-right ${bold ? "text-2xl font-bold tracking-tight text-foreground" : "text-sm text-foreground"}`}
      >
        {value}
      </dd>
    </div>
  );
}
