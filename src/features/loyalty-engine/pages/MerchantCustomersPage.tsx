// src/features/loyalty-engine/pages/MerchantCustomersPage.tsx
import { useEffect, useMemo, useState } from "react";
import { Users, Search, Loader2 } from "lucide-react";
import {
  merchantCustomersApi,
  type MerchantCustomer,
} from "@/features/customer-management/api/merchant-customers";
import { formatCurrency } from "@/shared/lib/currency";
import { useAuth } from "@/shared/lib/auth";
import { Pagination, paginate } from "@/shared/components/Pagination";
import { MerchantCustomerList } from "../components/MerchantCustomerList";

export function MerchantCustomersPage() {
  const [customers, setCustomers] = useState<MerchantCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;
  const { merchantProfile } = useAuth();
  const currencySymbol = merchantProfile?.currency_symbol || "Rs";

  useEffect(() => {
    merchantCustomersApi
      .list()
      .then(setCustomers)
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.customer_name.toLowerCase().includes(q) ||
        (c.customer_phone || "").toLowerCase().includes(q) ||
        (c.customer_email || "").toLowerCase().includes(q) ||
        (c.membership_number || "").toLowerCase().includes(q),
    );
  }, [customers, query]);

  useEffect(() => { setPage(1); }, [query]);
  const paged = paginate(filtered, page, PAGE_SIZE);
  useEffect(() => { setPage(paged.page); }, [paged.page]);

  const totals = useMemo(() => {
    const active = customers.filter((c) => c.status === "active").length;
    const points = customers.reduce((sum, c) => sum + (c.points_balance || 0), 0);
    const spend = customers.reduce((sum, c) => sum + (c.total_spent || 0), 0);
    return { total: customers.length, active, points, spend };
  }, [customers]);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-5 w-5 text-ember" />
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              Customers
            </h1>
            <p className="text-xs text-muted-foreground">Everyone linked to your business</p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Total Customers</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">{totals.total}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Active Members</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">{totals.active}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Points Issued</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">
            {totals.points.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Total Spend</p>
          <p className="numeric mt-1 text-2xl font-bold text-foreground">
            {formatCurrency(totals.spend, currencySymbol, 0)}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, phone, email, or membership number..."
          aria-label="Search customers"
          className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-sm focus:border-ember focus:outline-none focus:ring-1 focus:ring-ember"
        />
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {query ? "No customers match your search." : "No customers yet."}
          </p>
        </div>
      ) : (
        <>
          <MerchantCustomerList filtered={paged.items} currencySymbol={currencySymbol} />
          <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} totalCount={paged.totalCount} pageSize={PAGE_SIZE} noun="customers" />
        </>
      )}
    </div>
  );
}
