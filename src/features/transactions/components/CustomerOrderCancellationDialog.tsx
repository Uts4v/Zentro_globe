import { AlertTriangle } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type CustomerOrderCancellationDialogProps = {
  setConfirmCancelId: Dispatch<SetStateAction<string | null>>;
  handleCancel: (id: string) => Promise<void>;
  confirmCancelId: string;
};

export function CustomerOrderCancellationDialog({
  setConfirmCancelId,
  handleCancel,
  confirmCancelId,
}: CustomerOrderCancellationDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-3xl border border-border bg-background p-6 shadow-xl space-y-4"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-foreground">Cancel Order</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Are you sure you want to cancel this order? This action cannot be undone.
          </p>
        </div>
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setConfirmCancelId(null)}
            className="flex-1 rounded-xl border border-border py-2.5 text-sm font-medium hover:bg-mist transition-colors"
          >
            Keep Order
          </button>
          <button
            onClick={() => handleCancel(confirmCancelId)}
            className="flex-1 rounded-xl bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground hover:opacity-90 transition-opacity"
          >
            Yes, Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
