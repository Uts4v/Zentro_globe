import type { TableOrderContext, FulfillmentType } from "@/shared/lib/store";
import { Link } from "@tanstack/react-router";
import { Utensils, ShoppingBag, Truck, Scan } from "lucide-react";

const fulfillmentOptions = [
  { key: "dine_in", label: "Dine-in", icon: Utensils },
  { key: "pickup", label: "Pickup", icon: ShoppingBag },
  { key: "delivery", label: "Delivery", icon: Truck },
] as const;

type CartFulfillmentOptionsProps = {
  fulfillmentType: FulfillmentType;
  setFulfillmentType: (ft: FulfillmentType) => void;
  activeTable: TableOrderContext | null;
};

export function CartFulfillmentOptions({
  fulfillmentType,
  setFulfillmentType,
  activeTable,
}: CartFulfillmentOptionsProps) {
  return (
    <section
      aria-labelledby="bag-fulfillment"
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <h2 id="bag-fulfillment" className="mb-3 font-editorial text-[27px] leading-none">
        Order type
      </h2>
      <div
        className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
        role="group"
        aria-label="Order type"
      >
        {fulfillmentOptions.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={fulfillmentType === key}
            onClick={() => setFulfillmentType(key)}
            className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[12px] font-bold text-foreground transition-colors hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:flex-row sm:gap-2 sm:text-sm"
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      {fulfillmentType === "dine_in" &&
        (activeTable ? (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-background p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
              <Utensils className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="wrap-break-word text-sm font-bold">{activeTable.tableName}</p>
              <p className="text-xs text-muted-foreground">Scanned · Table order</p>
            </div>
            <button
              type="button"
              onClick={() => setFulfillmentType("pickup")}
              className="min-h-[44px] shrink-0 px-1 text-xs font-bold text-primary underline-offset-4 hover:underline"
            >
              Change
            </button>
          </div>
        ) : (
          <Link
            to="/"
            className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-primary/30 bg-background p-3 hover:bg-muted"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
              <Scan className="size-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold">Scan your table QR</span>
              <span className="block text-xs text-muted-foreground">
                Required for dine-in orders
              </span>
            </span>
          </Link>
        ))}
    </section>
  );
}
