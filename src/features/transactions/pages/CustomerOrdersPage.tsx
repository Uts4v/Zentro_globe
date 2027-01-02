import { useCustomerOrders } from "../hooks/useCustomerOrders";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, ArrowLeft } from "lucide-react";
import { Pagination, paginate } from "@/shared/components/Pagination";

import { OrderRow } from "../components/CustomerOrderRow";
import { CustomerOrderCancellationDialog } from "../components/CustomerOrderCancellationDialog";

export function CustomerOrdersPage() {
  if (typeof window === "undefined") return null;
  return <CustomerOrdersContent />;
}

function CustomerOrdersContent() {
  const { orders, loading, error, setError, cancelOrder } = useCustomerOrders();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [pastPage, setPastPage] = useState(1);
  const PAGE_SIZE = 10;

  async function handleCancel(id: string) {
    setCancelling(id);
    setConfirmCancelId(null);
    try {
      await cancelOrder(id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to cancel order");
    } finally {
      setCancelling(null);
    }
  }

  const active = orders.filter((o) => !["completed", "cancelled"].includes(o.status));
  const past = orders.filter((o) => ["completed", "cancelled"].includes(o.status));
  const activePaged = paginate(active, activePage, PAGE_SIZE);
  const pastPaged = paginate(past, pastPage, PAGE_SIZE);

  useEffect(() => {
    setActivePage(activePaged.page);
  }, [activePaged.page]);
  useEffect(() => {
    setPastPage(pastPaged.page);
  }, [pastPaged.page]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 pb-24 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground transition-colors hover:bg-mist hover:text-foreground"
          aria-label="Back to home"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">History</p>
          <h1 className="font-display text-3xl sm:text-4xl text-foreground">My Orders</h1>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="glass rounded-3xl py-20 text-center">
          <p className="text-4xl">🛍️</p>
          <p className="mt-3 text-sm text-muted-foreground">
            No orders yet — place your first one!
          </p>
        </div>
      ) : (
        <>
          {/* Active orders */}
          {active.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-2xl text-foreground">Active</h2>
              {activePaged.items.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  expanded={expanded === order.id}
                  onToggle={() => setExpanded((p) => (p === order.id ? null : order.id))}
                  onCancel={() => setConfirmCancelId(order.id)}
                  cancelling={cancelling === order.id}
                />
              ))}
              <Pagination
                page={activePaged.page}
                totalPages={activePaged.totalPages}
                onPage={setActivePage}
                totalCount={activePaged.totalCount}
                pageSize={PAGE_SIZE}
                noun="orders"
              />
            </section>
          )}

          {/* Past orders */}
          {past.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-2xl text-foreground">Past</h2>
              {pastPaged.items.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  expanded={expanded === order.id}
                  onToggle={() => setExpanded((p) => (p === order.id ? null : order.id))}
                  cancelling={false}
                />
              ))}
              <Pagination
                page={pastPaged.page}
                totalPages={pastPaged.totalPages}
                onPage={setPastPage}
                totalCount={pastPaged.totalCount}
                pageSize={PAGE_SIZE}
                noun="orders"
              />
            </section>
          )}
        </>
      )}

      {/* Cancel Confirmation Modal */}
      {confirmCancelId && (
        <CustomerOrderCancellationDialog
          setConfirmCancelId={setConfirmCancelId}
          handleCancel={handleCancel}
          confirmCancelId={confirmCancelId}
        />
      )}
    </div>
  );
}
