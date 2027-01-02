import { useState, useEffect } from "react";
import { usePosStore } from "../store";
import { formatCurrency } from "@/shared/lib/currency";
import {
  posApplyDiscount,
  posRemoveDiscount,
  posWorkerLogin,
  type PosBillPricing,
  ShiftWorker,
} from "../api";
import { usePosCartPricing } from "../register/usePosCartPricing";
import { X, Percent, DollarSign, Lock, AlertTriangle, Check, Loader2 } from "lucide-react";

/** One line the cashier can restrict a discount to. */
export type DiscountTarget = {
  key: string;
  name: string;
  quantity: number;
  amount: number;
  /** Free/complimentary lines are not discountable. */
  excluded?: boolean;
};

interface DiscountModalProps {
  open: boolean;
  contained?: boolean;
  /** For an existing order, receives the bill as the server re-priced it. */
  onApplied: (pricing?: PosBillPricing) => void;
  onClose: () => void;
  /**
   * An order that already exists (sent, bill printed, not yet paid). The
   * discount is applied or removed on the server straight away, which
   * re-prices the bill. Without it the modal sets the cart's discount.
   */
  order?: { uuid: string; subtotal: number; hasDiscount: boolean };
  /** Order lines that can be selected; omitted when line targeting is unavailable. */
  items?: DiscountTarget[];
}

/**
 * Chooses a manual discount.
 *
 * For the cart it is stored on the cart and applied by the server right after
 * the order is created. For an existing order it is sent to the server now.
 * Either way the discount is always priced by the backend (and re-validated
 * if the order changes).
 */
export default function DiscountModal({
  open,
  contained = false,
  onApplied,
  onClose,
  order,
  items,
}: DiscountModalProps) {
  const currentWorker = usePosStore((s) => s.currentWorker);
  const cart = usePosStore((s) => s.cart);
  const setPendingDiscount = usePosStore((s) => s.setPendingDiscount);
  const cartPricing = usePosCartPricing();
  const posSettings = usePosStore((s) => s.posSettings);
  const discountsEnabled = Boolean(posSettings?.discounts_enabled);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const [type, setType] = useState<"percentage" | "fixed">("percentage");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [targetMode, setTargetMode] = useState<"order" | "items">("order");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manager approval state
  const [needsApproval, setNeedsApproval] = useState(false);
  const [managerWorker, setManagerWorker] = useState<ShiftWorker | null>(null);
  const [managerPin, setManagerPin] = useState("");
  const [managerError, setManagerError] = useState<string | null>(null);
  const [verifyingManager, setVerifyingManager] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetMode("order");
    setSelectedKeys([]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const numValue = parseFloat(value) || 0;
  const maxDiscount = posSettings ? parseFloat(posSettings.max_worker_discount_percent) : 0;
  const approvalThreshold = posSettings ? parseFloat(posSettings.manager_approval_threshold) : 0;

  const exceedsLimit =
    type === "percentage"
      ? numValue > maxDiscount && maxDiscount > 0
      : numValue > approvalThreshold && approvalThreshold > 0;

  const targets =
    items ??
    (order
      ? []
      : cart.map((line) => ({
          key: line.key,
          name: line.name,
          quantity: line.quantity,
          amount: line.subtotal,
          excluded: line.is_free,
        })));
  const selectableTargets = targets.filter((target) => !target.excluded);
  const selectedKeysValid = selectedKeys.filter((key) =>
    selectableTargets.some((target) => target.key === key),
  );
  const selectedSubtotal = selectableTargets
    .filter((target) => selectedKeysValid.includes(target.key))
    .reduce((sum, target) => sum + target.amount, 0);

  const restrictToItems = targetMode === "items" && selectableTargets.length > 0;
  const subtotalValue = restrictToItems
    ? selectedSubtotal
    : order
      ? order.subtotal
      : cartPricing.subtotalValue;
  const exceedsSubtotal = type === "fixed" && numValue > subtotalValue;
  const canSubmit =
    discountsEnabled &&
    numValue > 0 &&
    !submitting &&
    !exceedsSubtotal &&
    (!restrictToItems || selectedKeysValid.length > 0) &&
    (type === "fixed" || (numValue > 0 && numValue <= 100));

  function toggleTarget(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  async function handleManagerVerify() {
    if (!managerWorker || managerPin.length < 4) return;
    setVerifyingManager(true);
    setManagerError(null);

    try {
      await posWorkerLogin(managerWorker.id, managerPin);
      setNeedsApproval(false);
      // Now submit with manager approval
      await doSubmit(managerWorker.id);
    } catch (err: any) {
      setManagerError(err?.message || "Invalid PIN");
      setManagerPin("");
    } finally {
      setVerifyingManager(false);
    }
  }

  async function doSubmit(authorizedByWorkerId?: string) {
    if (!currentWorker || !usePosStore.getState().posSettings?.discounts_enabled) return;
    setSubmitting(true);
    setError(null);

    try {
      const orderItemIds = restrictToItems
        ? selectedKeysValid.map((key) => Number(key)).filter((id) => Number.isFinite(id))
        : undefined;
      if (order) {
        const res = await posApplyDiscount({
          order_id: order.uuid,
          worker_id: currentWorker.id,
          discount_type: type,
          discount_value: numValue,
          reason,
          authorized_by_worker_id: authorizedByWorkerId,
          source: "pos",
          ...(orderItemIds?.length ? { order_item_ids: orderItemIds } : {}),
        });
        onApplied(res.pricing);
      } else {
        setPendingDiscount({
          type,
          value: numValue,
          reason,
          authorizedByWorkerId,
          ...(restrictToItems && selectedKeysValid.length
            ? { lineKeys: selectedKeysValid }
            : {}),
        });
        onApplied();
      }
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message ? err.message : "The discount could not be applied.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove() {
    if (!order || !currentWorker) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await posRemoveDiscount({ order_id: order.uuid, worker_id: currentWorker.id });
      onApplied(res.pricing);
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message ? err.message : "The discount could not be removed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit() {
    if (!canSubmit) return;

    if (exceedsLimit && !needsApproval) {
      // Require manager approval
      setNeedsApproval(true);
      return;
    }

    await doSubmit();
  }

  const overlayClass = `${contained ? "absolute p-2" : "fixed"} inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm`;
  const panelClass = `${contained ? "max-h-full overflow-y-auto" : "mx-4"} w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl`;

  // ── Manager PIN verification overlay ──
  if (needsApproval) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="discount-manager-title"
        className={overlayClass}
      >
        <div className={panelClass}>
          <div className="mb-4 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-amber-100">
              <Lock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <h3 id="discount-manager-title" className="text-base font-bold text-foreground">
                Manager Approval Required
              </h3>
              <p className="text-xs text-muted-foreground">
                This discount exceeds your limit. A manager must approve.
              </p>
            </div>
          </div>

          {/* Manager selection */}
          <div className="mb-3">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Manager</label>
            <select
              onChange={(e) => {
                const workers = usePosStore.getState().workers;
                const w = workers.find((w) => w.id === e.target.value);
                setManagerWorker(w ?? null);
              }}
              className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
            >
              <option value="">Select manager...</option>
              {usePosStore
                .getState()
                .workers.filter((w) => w.role === "manager" || w.can_apply_discount)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.display_name} ({w.role})
                  </option>
                ))}
            </select>
          </div>

          {/* Manager PIN */}
          <div className="mb-3">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Manager PIN
            </label>
            <input
              type="password"
              maxLength={4}
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, ""))}
              placeholder="4-digit PIN"
              autoFocus
              className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-center text-lg tracking-[0.5em] focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
            />
          </div>

          {(!discountsEnabled || managerError) && (
            <p className="mb-3 text-center text-xs text-destructive">
              {discountsEnabled ? managerError : "Discounts are turned off in POS settings."}
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => {
                setNeedsApproval(false);
                setManagerWorker(null);
                setManagerPin("");
                setManagerError(null);
              }}
              className="flex-1 rounded-xl border border-border py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              onClick={handleManagerVerify}
              disabled={
                !discountsEnabled || !managerWorker || managerPin.length < 4 || verifyingManager
              }
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground hover:bg-(--primary-hover) disabled:opacity-40"
            >
              {verifyingManager ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Approve"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main discount form ──
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="discount-title" className={overlayClass}>
      <div className={panelClass}>
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <h3 id="discount-title" className="text-base font-bold text-foreground">
            {order?.hasDiscount ? "Edit Discount" : "Apply Discount"}
          </h3>
          <button
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Type toggle */}
        <div className="mb-4 flex gap-2">
          <button
            onClick={() => setType("percentage")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors ${
              type === "percentage"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Percent className="h-4 w-4" />
            Percentage
          </button>
          <button
            onClick={() => setType("fixed")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors ${
              type === "fixed"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <DollarSign className="h-4 w-4" />
            Fixed ({currencySymbol})
          </button>
        </div>

        {/* Value input */}
        <div className="mb-4">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            {type === "percentage" ? "Discount %" : `Amount (${currencySymbol})`}
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-muted-foreground">
              {type === "percentage" ? "%" : currencySymbol}
            </span>
            <input
              type="number"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="0"
              min={0}
              max={type === "percentage" ? 100 : undefined}
              autoFocus
              className="w-full rounded-xl border border-border bg-muted/50 py-3 pl-12 pr-4 text-lg font-bold focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
            />
          </div>
          {type === "percentage" && maxDiscount > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">Your limit: {maxDiscount}%</p>
          )}
        </div>

        {/* Reason */}
        <div className="mb-4">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Reason (optional)
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. VIP customer, complaint..."
            className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
          />
        </div>

        {/* Item targeting */}
        {selectableTargets.length > 0 && (
          <div className="mb-4">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Apply to
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTargetMode("order")}
                className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  targetMode === "order"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                Whole order
              </button>
              <button
                type="button"
                onClick={() => setTargetMode("items")}
                className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  targetMode === "items"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                Selected items
              </button>
            </div>
            {restrictToItems && (
              <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-border">
                {selectableTargets.map((target) => (
                  <label
                    key={target.key}
                    className="flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2 last:border-b-0 hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedKeysValid.includes(target.key)}
                      onChange={() => toggleTarget(target.key)}
                      className="h-4 w-4 accent-ink"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                      {target.quantity}x {target.name}
                    </span>
                    <span className="numeric text-xs text-muted-foreground">
                      {formatCurrency(target.amount, currencySymbol)}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {restrictToItems && selectedKeysValid.length === 0 && (
              <p className="mt-1 text-xs text-muted-foreground">Select at least one item.</p>
            )}
          </div>
        )}

        {/* Warning for exceeding limit */}
        {exceedsLimit && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              This discount exceeds your limit. A manager will need to approve it with their PIN.
            </p>
          </div>
        )}

        {/* Error */}
        {(!discountsEnabled || error) && (
          <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs text-red-600">
            {discountsEnabled ? error : "Discounts are turned off in POS settings."}
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-ember py-3 text-sm font-bold text-white shadow-(--shadow-ember) hover:brightness-105 disabled:opacity-40"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Applying...
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              {order?.hasDiscount ? "Update Discount" : "Apply Discount"}
            </>
          )}
        </button>
        {order?.hasDiscount && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={submitting}
            className="mt-2 min-h-[44px] w-full rounded-xl border border-destructive/30 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-40"
          >
            Remove discount
          </button>
        )}
      </div>
    </div>
  );
}
