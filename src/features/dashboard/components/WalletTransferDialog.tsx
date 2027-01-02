import { useQueryClient } from "@tanstack/react-query";
import { customerKeys } from "@/features/customer-management/hooks/useCustomerData";
import { X as XIcon, QrCode, SendHorizontal, Loader2 } from "lucide-react";
import { Suspense } from "react";
import { TransferForm } from "@/features/transfers/components/TransferForm";
import { PersonalQR } from "./CustomerQrDialogs";
import type { Dispatch, SetStateAction } from "react";

type WalletTransferDialogProps = {
  setShowTransfer: Dispatch<SetStateAction<boolean>>;
  setTransferMode: Dispatch<SetStateAction<"send" | "receive">>;
  transferMode: "send" | "receive";
  selectedMerchantId: string;
};

export function WalletTransferDialog({
  setShowTransfer,
  setTransferMode,
  transferMode,
  selectedMerchantId,
}: WalletTransferDialogProps) {
  const queryClient = useQueryClient();
  return (
    <section className="min-w-0 px-5">
      <div
        className="overflow-hidden rounded-[24px] bg-card p-5"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="flex min-w-0 items-center justify-between">
          <h3 className="font-display min-w-0 truncate text-xl text-foreground">Transfer Points</h3>
          <button
            onClick={() => setShowTransfer(false)}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist text-muted-foreground transition-colors hover:bg-accent"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex gap-1.5 rounded-2xl bg-mist p-1">
          <button
            onClick={() => setTransferMode("send")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-[14px] py-2.5 text-xs font-medium transition-all ${
              transferMode === "send" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
            style={transferMode === "send" ? { boxShadow: "0 1px 3px rgba(0,0,0,0.06)" } : {}}
          >
            <SendHorizontal className="h-4 w-4" /> Send
          </button>
          <button
            onClick={() => setTransferMode("receive")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-[14px] py-2.5 text-xs font-medium transition-all ${
              transferMode === "receive" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
            style={transferMode === "receive" ? { boxShadow: "0 1px 3px rgba(0,0,0,0.06)" } : {}}
          >
            <QrCode className="h-4 w-4" /> Receive
          </button>
        </div>
        <div className="mt-4 overflow-hidden">
          {transferMode === "send" ? (
            <TransferForm
              compact
              preselectedMerchantId={selectedMerchantId}
              onSuccess={() => {
                void queryClient.invalidateQueries({
                  queryKey: customerKeys.wallet(selectedMerchantId),
                });
                void queryClient.invalidateQueries({ queryKey: customerKeys.profile() });
              }}
            />
          ) : (
            <Suspense
              fallback={
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              }
            >
              <PersonalQR />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
}
