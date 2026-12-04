import { Loader2, AlertCircle, Sparkles } from "lucide-react";
import type { OrderPreview } from "@/shared/types/api.types";
import { Row } from "./CartLine";

type CartCheckoutSummaryProps = {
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
    <section
      aria-labelledby="bag-summary"
      className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/25 bg-primary px-4 py-4 text-primary-foreground sm:px-5">
        <h2 id="bag-summary" className="font-editorial text-[30px] leading-none">
          Order summary
        </h2>
        {previewing && (
          <span role="status" className="inline-flex items-center gap-1.5 text-xs">
            <Loader2 className="size-3.5 motion-safe:animate-spin" /> Updating
          </span>
        )}
      </div>
      <div className="p-4 sm:p-5">
        <dl className="space-y-1">
          <Row label="Subtotal" value={money(subtotal)} />
          {preview && Number(preview.discount_amount ?? 0) > 0 && (
            <Row label="Discount" value={`−${money(preview.discount_amount ?? 0)}`} />
          )}
          {preview?.charges
            ?.filter((c) => Number(c.amount) > 0)
            .map((c) => (
              <Row key={c.kind} label={c.label} value={money(c.amount)} />
            ))}
          {preview &&
            taxValue > 0 &&
            (preview.tax_breakdown.length > 0 ? (
              preview.tax_breakdown.map((t) => (
                <Row
                  key={t.name}
                  label={`${t.name || "Tax"} (${t.rate}%)${preview.prices_include_tax ? " incl." : ""}`}
                  value={money(t.amount)}
                />
              ))
            ) : (
              <Row label="Tax" value={money(taxValue)} />
            ))}
          <Row label={preview ? "Total" : "Estimated total"} value={money(total)} bold />
        </dl>
        <p className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden="true" /> You’ll earn
          </span>
          <span className="font-bold tabular-nums text-primary">+{points} pts</span>
        </p>
        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {error}
          </div>
        )}
        <button
          type="button"
          onClick={handlePlaceOrder}
          disabled={placing || !!error}
          className="mt-4 flex min-h-[52px] w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {placing ? (
            <span className="flex items-center gap-2">
              <Loader2 className="size-4 motion-safe:animate-spin" /> Placing order…
            </span>
          ) : (
            <>
              <span>Place order</span>
              <span className="tabular-nums">{money(total)}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
