import DebitTopupModal from "@/features/pos/screens/DebitTopupModal";
import CreditSaleModal from "@/features/pos/screens/CreditSaleModal";
import CreditRepaymentModal from "@/features/pos/screens/CreditRepaymentModal";
import CreateDebitAccountModal from "@/features/pos/screens/CreateDebitAccountModal";
import CreateCreditAccountModal from "@/features/pos/screens/CreateCreditAccountModal";
import type { DebitAccount, CreditAccount } from "@/features/pos/api";

type PosAccountDialogsProps = {
  topupAccount: DebitAccount | null;
  creditSaleAccount: CreditAccount | null;
  creditRepayAccount: CreditAccount | null;
  creditSaleOrderId: string;
  showCreateDebit: boolean;
  showCreateCredit: boolean;
  onCloseTopup: () => void;
  onCloseSale: () => void;
  onCloseRepayment: () => void;
  onCloseDebit: () => void;
  onCloseCredit: () => void;
  onCreated: () => void;
};

export function PosAccountDialogs({
  topupAccount,
  creditSaleAccount,
  creditRepayAccount,
  creditSaleOrderId,
  showCreateDebit,
  showCreateCredit,
  onCloseTopup,
  onCloseSale,
  onCloseRepayment,
  onCloseDebit,
  onCloseCredit,
  onCreated,
}: PosAccountDialogsProps) {
  return (
    <>
      {topupAccount && (
        <DebitTopupModal
          open={!!topupAccount}
          account={topupAccount}
          onDone={onCloseTopup}
          onClose={onCloseTopup}
        />
      )}
      {creditSaleAccount && (
        <CreditSaleModal
          open={!!creditSaleAccount}
          account={creditSaleAccount}
          orderId={creditSaleOrderId}
          onDone={onCloseSale}
          onClose={onCloseSale}
        />
      )}
      {creditRepayAccount && (
        <CreditRepaymentModal
          open={!!creditRepayAccount}
          account={creditRepayAccount}
          onDone={onCloseRepayment}
          onClose={onCloseRepayment}
        />
      )}
      {showCreateDebit && (
        <CreateDebitAccountModal
          open={showCreateDebit}
          onDone={onCreated}
          onClose={onCloseDebit}
        />
      )}
      {showCreateCredit && (
        <CreateCreditAccountModal
          open={showCreateCredit}
          onDone={onCreated}
          onClose={onCloseCredit}
        />
      )}
    </>
  );
}
