import { Loader2 } from "lucide-react";
import { type PointTransaction } from "@/shared/types/api.types";
import { ErrorBanner, EmptyState } from "@/shared/components/LoyaltyShared";

type LoyaltyPointsHistoryProps = {
  transactionsError: string;
  transactionsLoading: boolean;
  transactions: PointTransaction[];
};

export function LoyaltyPointsHistory({
  transactionsError,
  transactionsLoading,
  transactions,
}: LoyaltyPointsHistoryProps) {
  return (
    <section>
      <div className="mb-4">
        <h2 className="font-display text-2xl text-foreground">Point Transactions</h2>
        <p className="text-xs text-muted-foreground">
          Log of all points awarded or redeemed across your store.
        </p>
      </div>
      {transactionsError && <ErrorBanner message={transactionsError} />}
      {transactionsLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState
          icon="📝"
          title="No transactions yet"
          sub="Transactions will appear here when customers earn or spend points."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="font-medium p-3">Date</th>
                <th className="font-medium p-3">Customer</th>
                <th className="font-medium p-3">Type</th>
                <th className="font-medium p-3">Points</th>
                <th className="font-medium p-3">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-mist/50 transition-colors">
                  <td className="p-3 text-xs text-muted-foreground">
                    {new Date(tx.created_at).toLocaleString()}
                  </td>
                  <td className="p-3">{tx.customer_name}</td>
                  <td className="p-3 text-xs capitalize">
                    {tx.transaction_type.toLowerCase().replace("_", " ")}
                  </td>
                  <td
                    className={`p-3 font-medium ${tx.points >= 0 ? "text-emerald-600" : "text-rose-600"}`}
                  >
                    {tx.points > 0 ? "+" : ""}
                    {tx.points}
                  </td>
                  <td className="p-3 text-muted-foreground">{tx.balance_after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
