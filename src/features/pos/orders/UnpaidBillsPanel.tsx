import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Armchair, Loader2, ReceiptText, Search } from "lucide-react";
import { useDebouncedValue } from "@/shared/hooks/use-debounce";
import { formatCurrency } from "@/shared/lib/currency";
import { posGetSavedOrder, posListOrdersPaged, type PosOrder, type PosOrdersPage } from "../api";
import { orderNumber } from "../offline/documents";
import { useOnlineStatus } from "../offline/hooks";
import { tableLabel } from "../printing/table-label";
import { usePosStore } from "../store";
import CollectPaymentSheet from "../payments/CollectPaymentSheet";

const payableStatuses = ["pending", "confirmed", "preparing", "ready", "completed"];
const payableStatusFilter = payableStatuses.join(",");
const pageSize = 12;

function isUnpaidBill(order: PosOrder) {
  return order.payment_status === "unpaid" && payableStatuses.includes(order.status);
}

export default function UnpaidBillsPanel({ onBack }: { onBack: () => void }) {
  const isOnline = useOnlineStatus();
  const currency = usePosStore((state) => state.posSettings?.currency_symbol) || "Rs";
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim(), 250);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PosOrdersPage | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [checking, setChecking] = useState<string | null>(null);
  const [selected, setSelected] = useState<PosOrder | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const returnToSearch = useRef(false);

  useEffect(() => {
    if (!selected && returnToSearch.current) {
      returnToSearch.current = false;
      searchInput.current?.focus({ preventScroll: true });
    }
  }, [selected]);

  useEffect(() => {
    if (!isOnline || selected || query !== search.trim()) return;
    let ignore = false;
    posListOrdersPaged(page, pageSize, query, payableStatusFilter, "unpaid").then(
      (response) => {
        if (!ignore) {
          setLoadError(false);
          setResult(response);
        }
      },
      () => {
        if (!ignore) setLoadError(true);
      },
    );
    return () => {
      ignore = true;
    };
  }, [isOnline, page, query, reload, search, selected]);

  useEffect(() => {
    if (!checking || !isOnline) return;
    const controller = new AbortController();
    // Re-read the exact saved ticket before showing a full-bill charge.
    posGetSavedOrder(checking, controller.signal).then(
      (order) => {
        if (controller.signal.aborted) return;
        if (order && isUnpaidBill(order)) setSelected(order);
        else
          setSelectionError(
            "This bill is no longer fully unpaid. Refresh the list or check Orders.",
          );
        setChecking(null);
      },
      () => {
        if (controller.signal.aborted) return;
        setSelectionError("Couldn’t open the bill. Select it again to retry.");
        setChecking(null);
      },
    );
    return () => controller.abort();
  }, [checking, isOnline]);

  function loadPage(next: number) {
    setChecking(null);
    setSelectionError(null);
    setLoadError(false);
    setResult(null);
    setPage(next);
    setReload((value) => value + 1);
  }

  function closeBill() {
    returnToSearch.current = true;
    setSelected(null);
    loadPage(1);
  }

  const bills = result?.results.filter(isUnpaidBill);
  return (
    <section
      aria-labelledby="pos-unpaid-title"
      className="flex min-h-0 flex-1 flex-col bg-background"
    >
      <header className="shrink-0 border-b border-border bg-linear-to-br from-primary/12 to-card px-4 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Back to menu"
            onClick={onBack}
            className="grid size-[44px] shrink-0 place-items-center rounded-full border border-primary/20 bg-card/60 text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-widest text-primary uppercase">Register</p>
            <h2 id="pos-unpaid-title" className="font-editorial text-4xl leading-none">
              Unpaid bills
            </h2>
          </div>
          <ReceiptText className="size-7 shrink-0 text-primary" aria-hidden="true" />
        </div>
        <label className="relative mt-4 block">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="sr-only">Find a table, order or customer</span>
          <input
            ref={searchInput}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              loadPage(1);
            }}
            placeholder="Table, order or customer"
            className="min-h-[44px] w-full rounded-xl border border-border bg-background pr-3 pl-9 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          />
        </label>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
        {isOnline && (loadError || selectionError) && (
          <div className="rounded-xl border border-destructive/30 bg-card px-3 pt-3">
            <p role="alert" className="text-sm text-foreground">
              {loadError ? "Couldn’t load unpaid bills." : selectionError}
            </p>
            <button
              type="button"
              onClick={() => loadPage(page)}
              className="min-h-[44px] text-sm font-bold text-primary hover:underline"
            >
              Refresh list
            </button>
          </div>
        )}
        {!isOnline ? (
          <p role="status" className="text-sm text-muted-foreground">
            You’re offline. Use Orders to find bills saved on this device.
          </p>
        ) : loadError ? null : !result ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading bills…
          </p>
        ) : !bills?.length ? (
          <p
            role="status"
            className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground"
          >
            {query ? "No unpaid bills match your search." : "No unpaid bills."}
          </p>
        ) : (
          <>
            <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {result.count} {query ? "matching" : "unpaid"} {result.count === 1 ? "bill" : "bills"}
            </p>
            <ul aria-label="Unpaid bills" className="space-y-2.5">
              {bills.map((bill) => {
                const table = tableLabel(bill.table_name_snapshot, bill.table_number_snapshot);
                const order = `Order ${orderNumber(bill)}`;
                const BillIcon = table ? Armchair : ReceiptText;
                const isChecking = checking === bill.uuid;
                return (
                  <li key={bill.uuid}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectionError(null);
                        setChecking(bill.uuid);
                      }}
                      disabled={checking !== null}
                      className="flex min-h-[76px] w-full items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 text-left transition-colors enabled:hover:border-primary/50 enabled:hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-wait"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <BillIcon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-anywhere text-base leading-tight font-extrabold">
                          {table ? `Table ${table}` : order}
                        </span>
                        <span className="mt-1 block wrap-anywhere text-xs leading-snug text-muted-foreground">
                          {table ? order : null}
                          {table && bill.customer_name ? " · " : null}
                          {bill.customer_name || (!table ? "Walk-in" : null)}
                        </span>
                      </span>
                      <span className="flex w-24 max-w-[48%] shrink-0 items-center gap-2 self-stretch border-l border-dashed border-border pl-2.5 min-[400px]:w-28">
                        <span className="min-w-0 flex-1 text-right">
                          <span className="block text-xs font-semibold text-muted-foreground">
                            Due
                          </span>
                          <span className="numeric block wrap-anywhere text-sm font-extrabold text-primary">
                            {formatCurrency(bill.total_amount, currency)}
                          </span>
                        </span>
                        {isChecking ? (
                          <Loader2
                            className="size-4 shrink-0 text-primary motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {isOnline && checking && (
          <p role="status" className="sr-only">
            Checking bill…
          </p>
        )}
      </div>
      {isOnline && result && result.total_pages > 1 && (
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-card px-4 text-sm">
          <button
            type="button"
            onClick={() => loadPage(page - 1)}
            disabled={page === 1}
            className="min-h-[44px] font-bold text-primary disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-muted-foreground">
            {page} / {result.total_pages}
          </span>
          <button
            type="button"
            onClick={() => loadPage(page + 1)}
            disabled={page >= result.total_pages}
            className="min-h-[44px] font-bold text-primary disabled:opacity-40"
          >
            Next
          </button>
        </footer>
      )}
      {selected && (
        <CollectPaymentSheet inline order={selected} onClose={closeBill} onPaid={closeBill} />
      )}
    </section>
  );
}
