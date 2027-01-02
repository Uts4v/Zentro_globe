import { useEffect, useState } from "react";
import { usePosStore } from "../store";
import { formatCurrency } from "@/shared/lib/currency";
import { Pagination, paginate } from "@/shared/components/Pagination";
import {
  posListDebitAccounts,
  posListCreditAccounts,
  DebitAccount as DebitAccountType,
  CreditAccount as CreditAccountType,
} from "../api";
import {
  Wallet,
  Search,
  Plus,
  Loader2,
  CreditCard,
  Minus,
  ArrowUpRight,
  ArrowDownLeft,
  UserPlus,
} from "lucide-react";

type Tab = "credit" | "debit";

interface AccountListProps {
  onTopup: (account: DebitAccountType) => void;
  onCreditSale?: (account: CreditAccountType) => void;
  onCreditRepayment?: (account: CreditAccountType) => void;
  onCreateDebit?: () => void;
  onCreateCredit?: () => void;
}

export default function AccountList({
  onTopup,
  onCreditSale,
  onCreditRepayment,
  onCreateDebit,
  onCreateCredit,
}: AccountListProps) {
  const posSettings = usePosStore((s) => s.posSettings);
  const currencySymbol = posSettings?.currency_symbol || "Rs";
  const [tab, setTab] = useState<Tab>("debit");
  const [debitAccounts, setDebitAccounts] = useState<DebitAccountType[]>([]);
  const [creditAccounts, setCreditAccounts] = useState<CreditAccountType[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        posListDebitAccounts(),
        posListCreditAccounts().catch(() => []),
      ]);
      if (results[0].status === "fulfilled") {
        setDebitAccounts(results[0].value);
      } else {
        const msg = results[0].reason?.message || "";
        if (msg.includes("403") || msg.toLowerCase().includes("not enabled")) {
          setError("Debit accounts are not enabled. Enable them in POS Settings.");
        }
      }
      if (results[1].status === "fulfilled") {
        setCreditAccounts(results[1].value);
      }
    } catch (err: any) {
      setError("Failed to load accounts. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const filteredDebit = debitAccounts.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return a.contact_name.toLowerCase().includes(q) || a.contact_phone.includes(q);
  });

  const filteredCredit = creditAccounts.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return a.contact_name.toLowerCase().includes(q) || a.contact_phone.includes(q);
  });

  useEffect(() => { setPage(1); }, [search, tab]);
  const activeList = (tab === "debit" ? filteredDebit : filteredCredit) as (DebitAccountType | CreditAccountType)[];
  const paged = paginate(activeList, page, PAGE_SIZE);
  useEffect(() => { setPage(paged.page); }, [paged.page]);

  const creditEnabled = posSettings?.credit_accounts_enabled ?? false;

  return (
    <div className="mx-auto max-w-4xl p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Accounts</h1>
          <p className="max-w-[40ch] text-xs text-muted-foreground">
            Manage customer credit and debit (wallet) accounts
          </p>
        </div>
        <button
          onClick={tab === "debit" ? onCreateDebit : onCreateCredit}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-(--primary-hover)"
        >
          <UserPlus className="h-4 w-4" />
          New Account
        </button>
      </div>

      {/* Tab toggle */}
      <div className="mb-4 flex gap-2">
        {(["debit", "credit"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-sm font-medium capitalize transition-colors ${
              tab === t
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {t === "debit" ? "Debit (Wallet)" : "Credit"}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search by name or phone..."
          aria-label="Search accounts"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-border bg-muted/50 py-2.5 pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
        />
      </div>

      {/* Account list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center py-16 text-muted-foreground">
          <Wallet className="mb-3 h-10 w-10 opacity-30" />
          <p className="text-sm text-destructive">{error}</p>
          <button
            onClick={loadAccounts}
            className="mt-3 rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Retry
          </button>
        </div>
      ) : tab === "debit" ? (
        filteredDebit.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-muted-foreground">
            <Wallet className="mb-3 h-10 w-10 opacity-30" />
            <p className="text-sm">No debit accounts found</p>
            {onCreateDebit && (
              <button
                onClick={onCreateDebit}
                className="mt-3 flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                <UserPlus className="h-4 w-4" />
                Create Debit Account
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {paged.items.map((account: any) => (
              <div
                key={account.id}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4"
              >
                <div className="grid h-12 w-12 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                  {(account.contact_name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">
                    {account.contact_name || "Walk-in"}
                  </p>
                  {account.contact_phone && (
                    <p className="text-xs text-muted-foreground">{account.contact_phone}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="numeric text-lg font-bold text-ink">
                    {formatCurrency(account.balance, currencySymbol)}
                  </p>
                  <p className="text-xs text-muted-foreground">balance</p>
                </div>
                <button
                  onClick={() => onTopup(account)}
                  aria-label={`Top up ${account.contact_name || "Walk-in"}`}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success/10 text-success hover:bg-success/20"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            ))}
            <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} totalCount={paged.totalCount} pageSize={PAGE_SIZE} noun="accounts" />
          </div>
        )
      ) : !creditEnabled ? (
        <div className="flex flex-col items-center py-16 text-muted-foreground">
          <CreditCard className="mb-3 h-10 w-10 opacity-30" />
          <p className="text-sm">Credit accounts are not enabled</p>
          <p className="text-xs text-muted-foreground">
            Enable them in POS Settings to use credit accounts
          </p>
        </div>
      ) : filteredCredit.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-muted-foreground">
          <CreditCard className="mb-3 h-10 w-10 opacity-30" />
          <p className="text-sm">No credit accounts found</p>
          {onCreateCredit && (
            <button
              onClick={onCreateCredit}
              className="mt-3 flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <UserPlus className="h-4 w-4" />
              Create Credit Account
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {(paged.items as any[]).map((account: any) => {
            const utilizationPct =
              Number(account.credit_limit) > 0
                ? (Number(account.current_balance) / Number(account.credit_limit)) * 100
                : 0;
            return (
              <div key={account.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-3 flex items-center gap-4">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-amber-500 text-lg font-bold text-white">
                    {(account.contact_name || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-foreground">
                      {account.contact_name || "Walk-in"}
                    </p>
                    {account.contact_phone && (
                      <p className="text-xs text-muted-foreground">{account.contact_phone}</p>
                    )}
                  </div>
                </div>

                {/* Credit info */}
                <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-muted/50 p-2">
                    <p className="text-muted-foreground">Limit</p>
                    <p className="numeric font-bold text-foreground">
                      {formatCurrency(account.credit_limit, currencySymbol)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-destructive/10 p-2">
                    <p className="text-destructive">Owed</p>
                    <p className="numeric font-bold text-destructive">
                      {formatCurrency(account.current_balance, currencySymbol)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-success/10 p-2">
                    <p className="text-success">Available</p>
                    <p className="numeric font-bold text-success">
                      {formatCurrency(account.available_credit, currencySymbol)}
                    </p>
                  </div>
                </div>

                {/* Utilization bar */}
                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-muted-foreground">Utilization</span>
                    <span className="font-medium">{utilizationPct.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${
                        utilizationPct > 80
                          ? "bg-destructive"
                          : utilizationPct > 50
                            ? "bg-warning"
                            : "bg-success"
                      }`}
                      style={{ width: `${Math.min(utilizationPct, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2">
                  {onCreditSale && (
                    <button
                      onClick={() => onCreditSale(account)}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-warning/10 px-3 py-2.5 text-sm font-medium text-warning hover:bg-warning/20"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                      New Sale
                    </button>
                  )}
                  {onCreditRepayment && (
                    <button
                      onClick={() => onCreditRepayment(account)}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-success/10 px-3 py-2.5 text-sm font-medium text-success hover:bg-success/20"
                    >
                      <Minus className="h-4 w-4" />
                      Record Payment
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} totalCount={paged.totalCount} pageSize={PAGE_SIZE} noun="accounts" />
        </div>
      )}
    </div>
  );
}
