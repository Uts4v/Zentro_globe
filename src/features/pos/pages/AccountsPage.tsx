import AccountList from "@/features/pos/screens/AccountList";
import { PosAccountDialogs } from "../components/PosAccountDialogs";
import { DebitAccount, CreditAccount } from "@/features/pos/api";
import { useState } from "react";

export function AccountsPage() {
  const [topupAccount, setTopupAccount] = useState<DebitAccount | null>(null);
  const [creditSaleAccount, setCreditSaleAccount] = useState<CreditAccount | null>(null);
  const [creditRepayAccount, setCreditRepayAccount] = useState<CreditAccount | null>(null);
  const [creditSaleOrderId, setCreditSaleOrderId] = useState("");
  const [showCreateDebit, setShowCreateDebit] = useState(false);
  const [showCreateCredit, setShowCreateCredit] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleCreated = () => setRefreshKey((k) => k + 1);

  function closeSale() {
    setCreditSaleAccount(null);
    setCreditSaleOrderId("");
  }

  return (
    <>
      <AccountList
        key={refreshKey}
        onTopup={(a) => setTopupAccount(a)}
        onCreditSale={(a) => {
          const orderId = prompt("Enter Order ID for this credit sale:");
          if (orderId) {
            setCreditSaleOrderId(orderId);
            setCreditSaleAccount(a);
          }
        }}
        onCreditRepayment={(a) => setCreditRepayAccount(a)}
        onCreateDebit={() => setShowCreateDebit(true)}
        onCreateCredit={() => setShowCreateCredit(true)}
      />
      <PosAccountDialogs
        topupAccount={topupAccount}
        creditSaleAccount={creditSaleAccount}
        creditRepayAccount={creditRepayAccount}
        creditSaleOrderId={creditSaleOrderId}
        showCreateDebit={showCreateDebit}
        showCreateCredit={showCreateCredit}
        onCloseTopup={() => setTopupAccount(null)}
        onCloseSale={closeSale}
        onCloseRepayment={() => setCreditRepayAccount(null)}
        onCloseDebit={() => setShowCreateDebit(false)}
        onCloseCredit={() => setShowCreateCredit(false)}
        onCreated={handleCreated}
      />
    </>
  );
}
