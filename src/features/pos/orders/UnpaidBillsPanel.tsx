import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { useDebouncedValue } from "@/shared/hooks/use-debounce";
import { formatCurrency } from "@/shared/lib/currency";
import { posListOrdersPaged, type PosOrder, type PosOrdersPage } from "../api";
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
    let ignore = false;
    // Re-read the exact saved ticket before showing a full-bill charge.
    posListOrdersPaged(1, 1, checking, payableStatusFilter, "unpaid").then(
      ({ results }) => {
        if (ignore) return;
        const order = results.find(
          (candidate) => candidate.uuid === checking && isUnpaidBill(candidate),
        );
        if (order) setSelected(order);
        else
          setSelectionError(
            "This bill is no longer fully unpaid. Refresh the list or check Orders.",
          );
        setChecking(null);
      },
      () => {
        if (ignore) return;
        setSelectionError("Couldn't check this bill. Try again.");
        setChecking(null);
      },
    );
    return () => {
      ignore = true;
    };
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
    <section aria-labelledby="pos-unpaid-title" className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-t-2 border-b border-t-primary border-b-border bg-primary/5 px-3">
        <div className="flex min-h-[52px] items-center gap-2">
          <button
            type="button"
            aria-label="Back to menu"
            onClick={onBack}
            className="grid size-[44px] shrink-0 place-items-center rounded-lg text-primary hover:bg-primary/10"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <h2 id="pos-unpaid-title" className="text-lg font-extrabold tracking-tight">
            Unpaid bills
          </h2>
        </div>
        <label className="relative mb-3 block">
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
            className="min-h-[44px] w-full rounded-lg border border-border bg-card pr-3 pl-9 text-sm"
          />
        </label>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {!isOnline ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            You’re offline. Use Orders to find bills saved on this device.
          </p>
        ) : loadError ? (
          <p role="alert" className="p-4 text-sm text-destructive">
            Couldn’t load unpaid bills.
          </p>
        ) : !result ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            Loading bills…
          </p>
        ) : !bills?.length ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            {query ? "No unpaid bills match your search." : "No unpaid bills."}
          </p>
        ) : (
          <ul aria-label="Unpaid bills" className="divide-y divide-dashed divide-border">
            {bills.map((bill) => {
              const table = tableLabel(bill.table_name_snapshot, bill.table_number_snapshot);
              return (
                <li key={bill.uuid}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionError(null);
                      setChecking(bill.uuid);
                    }}
                    disabled={checking !== null}
                    className="flex min-h-[62px] w-full items-center gap-3 px-4 py-2 text-left hover:bg-primary/5 disabled:cursor-wait"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-anywhere text-sm font-bold">
                        {table ? `Table ${table}` : `Order #${bill.id}`}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[table ? `Order #${bill.id}` : null, bill.customer_name]
                          .filter(Boolean)
                          .join(" · ") || "Walk-in"}
                      </span>
                    </span>
                    <span className="numeric text-right text-sm font-bold text-primary">
                      {formatCurrency(bill.total_amount, currency)}
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {isOnline && checking && (
          <p role="status" className="px-4 py-2 text-sm text-muted-foreground">
            Checking bill…
          </p>
        )}
        {isOnline && selectionError && (
          <p role="alert" className="px-4 py-2 text-sm text-destructive">
            {selectionError}
          </p>
        )}
        {isOnline && (loadError || selectionError) && (
          <button
            type="button"
            onClick={() => loadPage(page)}
            className="mx-4 min-h-[44px] text-sm font-bold text-primary hover:underline"
          >
            Refresh list
          </button>
        )}
      </div>
      {isOnline && result && result.total_pages > 1 && (
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 text-sm">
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
