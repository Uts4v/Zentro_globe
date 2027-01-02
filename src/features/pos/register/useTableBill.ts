import { useRef, useState } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { hasStaffPermission } from "@/shared/lib/staff-session";
import { safeUuid } from "@/shared/lib/utils";
import { posAppendOrderItems, posGetSavedOrder, posListTableStatuses, type PosOrder } from "../api";
import { useOnlineStatus } from "../offline/hooks";
import { cartToOrderItems, usePosStore } from "../store";
import { markLocalBatch } from "../voice/coordinator";

const openStatuses = ["pending", "confirmed", "preparing", "ready"];

function isOpenUnpaid(bill: PosOrder) {
  return bill.payment_status === "unpaid" && openStatuses.includes(bill.status);
}

export function useTableBill() {
  const order = usePosStore((state) => state.tableBill);
  const pending = usePosStore((state) => state.pendingTableAppend);
  const online = useOnlineStatus();
  const [selecting, setSelecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selection = useRef<AbortSignal | null>(null);
  const actionInProgress = useRef(false);
  const isUnpaid = Boolean(order && isOpenUnpaid(order));
  const canAppend = isUnpaid && online && hasStaffPermission("orders.create");
  const canPay = isUnpaid && online && hasStaffPermission("payments.take");

  async function select(id: number, wasOccupied: boolean, signal: AbortSignal) {
    if (usePosStore.getState().pendingTableAppend || actionInProgress.current) {
      throw new Error("Finish sending the added items before switching tables.");
    }
    selection.current = signal;
    setSelecting(true);
    try {
      const current = usePosStore.getState().tableBill;
      if (!online && (wasOccupied || current?.table_id === id)) {
        throw new Error("Reconnect to open the table’s saved bill.");
      }
      const live = online
        ? (await posListTableStatuses(signal)).tables.find((table) => table.id === id)
        : undefined;
      if (online && !live) throw new Error("This table is no longer available to you.");
      if (live && live.open_bill_count > 1) {
        throw new Error("This table has multiple open bills. Choose the correct bill in Orders.");
      }
      const bill = live?.bill ? await posGetSavedOrder(live.bill.uuid, signal) : null;
      if (
        live?.is_occupied &&
        (!bill || bill.table_id !== id || !openStatuses.includes(bill.status))
      ) {
        throw new Error("The table’s bill changed. Select the table again to refresh it.");
      }
      if (signal.aborted) return;

      const state = usePosStore.getState();
      const hasAdditions = state.cart.length > 0 || Boolean(state.cartNotes);
      if (current && current.uuid !== bill?.uuid && hasAdditions) {
        throw new Error("Send or clear the added items before switching tables.");
      }
      if (
        bill &&
        (state.pendingDiscount || state.pendingOffer || state.selectedCustomerId !== null)
      ) {
        throw new Error(
          "Clear the draft’s discount, reward or customer before opening a saved bill.",
        );
      }
      if (bill && hasAdditions && (!isOpenUnpaid(bill) || !hasStaffPermission("orders.create"))) {
        throw new Error("This bill cannot take more items. Clear the draft before opening it.");
      }

      setError("");
      usePosStore.setState({
        tableBill: bill ?? null,
        fulfillmentType: "dine-in",
        selectedTableId: bill ? null : id,
      });
    } finally {
      if (selection.current === signal) {
        selection.current = null;
        setSelecting(false);
      }
    }
  }

  async function sendItems() {
    const state = usePosStore.getState();
    const bill = state.tableBill;
    if (!bill?.table_id || !canAppend || actionInProgress.current || selection.current) return;
    if (!state.merchant || !state.device || !state.currentWorker) {
      setError("Sign in on a registered register before sending items.");
      return;
    }
    const previous = state.pendingTableAppend;
    if (!previous && state.cart.length === 0) return;
    const request = previous ?? {
      merchant_id: state.merchant.id,
      table_id: bill.table_id,
      fulfillment_type: "dine-in",
      items: cartToOrderItems(state.cart),
      notes: state.cartNotes,
      free_item_pin: state.freeItemPin ?? undefined,
      shift_id: state.activeShift?.id,
      worker_id: state.currentWorker.id,
      device_id: state.device.id,
      client_mutation_id: safeUuid(),
    };
    actionInProgress.current = true;
    setBusy(true);
    setError("");
    usePosStore.setState({ pendingTableAppend: request });
    try {
      const updated = await posAppendOrderItems(bill.uuid, request);
      if (updated.uuid !== bill.uuid) throw new Error("The server returned a different bill.");
      if (usePosStore.getState().pendingTableAppend !== request) return;
      if (!previous) markLocalBatch(updated);
      usePosStore.getState().clearCart();
      usePosStore.setState({ tableBill: updated, pendingTableAppend: null });
    } catch (failure) {
      if (usePosStore.getState().pendingTableAppend !== request) return;
      const status = (failure as { status?: number } | null)?.status;
      if (!previous && status && status >= 400 && status < 500 && status !== 408) {
        usePosStore.setState({ pendingTableAppend: null });
        setError(failure instanceof Error ? failure.message : "Couldn’t add the items.");
      } else {
        setError("Couldn’t confirm the items were sent. Retry to check the same submission.");
      }
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  }

  async function preparePayment() {
    const { tableBill: bill, pendingTableAppend, cart, cartNotes } = usePosStore.getState();
    if (
      !bill ||
      !canPay ||
      pendingTableAppend ||
      cart.length ||
      cartNotes ||
      actionInProgress.current ||
      selection.current
    ) {
      return false;
    }
    actionInProgress.current = true;
    setBusy(true);
    setError("");
    try {
      const latest = await posGetSavedOrder(bill.uuid);
      if (!latest || latest.table_id !== bill.table_id) {
        throw new Error("This bill moved or closed. Reopen the table to check it.");
      }
      if (usePosStore.getState().tableBill?.uuid !== bill.uuid) return false;
      usePosStore.setState({ tableBill: latest });
      if (!isOpenUnpaid(latest)) {
        throw new Error(
          "This bill is no longer fully unpaid. Review it in Orders before collecting payment.",
        );
      }
      if (latest.total_amount !== bill.total_amount) {
        const total = formatCurrency(
          Number(latest.total_amount),
          usePosStore.getState().posSettings?.currency_symbol || "Rs",
        );
        throw new Error(`The bill changed to ${total}. Review it before collecting payment.`);
      }
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t check this bill.");
      return false;
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  }

  function close() {
    const { cart, cartNotes, pendingTableAppend } = usePosStore.getState();
    if (cart.length || cartNotes || pendingTableAppend || actionInProgress.current) return;
    setError("");
    usePosStore.setState({ tableBill: null });
  }

  return {
    order,
    pending,
    selecting,
    busy,
    error,
    canAppend,
    canPay,
    select,
    sendItems,
    preparePayment,
    close,
  };
}
