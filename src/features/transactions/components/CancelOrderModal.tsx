import { useState } from "react";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { type Order } from "@/shared/types/api.types";

export function CancelOrderModal({
  order,
  onConfirm,
  onClose,
  loading,
}: {
  order: Order;
  onConfirm: (reason: string) => void;
  onClose: () => void;
  loading: boolean;
}) {
  const [reason, setReason] = useState("customer_request");

  return (
    <MerchantModal
      isOpen
      title={`Cancel order #${String(order.id).slice(0, 8)}?`}
      description="Customer will be notified immediately."
      size="max-w-md"
      dismissible={!loading}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="cancel-order-reason"
            className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
          >
            Reason
          </label>
          <select
            id="cancel-order-reason"
            value={reason}
            disabled={loading}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-2xl bg-mist px-4 text-sm text-foreground outline-none"
          >
            <option value="customer_request">Customer Request</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="store_closing">Store Closing</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="h-11 flex-1 rounded-2xl border border-border text-sm text-muted-foreground"
          >
            Keep order
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={loading}
            className="h-11 flex-1 rounded-2xl bg-destructive text-sm font-medium text-destructive-foreground disabled:opacity-50"
          >
            {loading ? "Cancelling…" : "Cancel order"}
          </button>
        </div>
      </div>
    </MerchantModal>
  );
}
