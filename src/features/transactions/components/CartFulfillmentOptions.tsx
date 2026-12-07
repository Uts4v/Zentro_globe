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
    <div className="mt-4 px-5">
      <section aria-labelledby="bag-fulfillment" className="glass-strong rounded-2xl p-4">
        <h2
          id="bag-fulfillment"
          className="mb-3 text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
        >
          Order type
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="bag-fulfillment">
          {fulfillmentOptions.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={fulfillmentType === key}
              onClick={() => setFulfillmentType(key)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-muted px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors aria-pressed:bg-foreground aria-pressed:text-background"
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        {fulfillmentType === "dine_in" && (
          <div className="mt-3">
            {activeTable ? (
              <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-100">
                  <Utensils className="size-4 text-blue-600" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="wrap-break-word text-sm font-medium text-blue-800">
                    {activeTable.tableName}
                  </p>
                  <p className="text-xs text-blue-500">Scanned · Table order</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFulfillmentType("pickup")}
                  className="shrink-0 text-xs text-blue-600 underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <Link
                to="/"
                className="flex items-center gap-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-100">
                  <Scan className="size-4 text-blue-600" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-blue-800">
                    Scan your table QR
                  </span>
                  <span className="block text-xs text-blue-500">Required for dine-in orders</span>
                </span>
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
