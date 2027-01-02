import { type Order } from "@/shared/types/api.types";
import { OrderCard } from "./MerchantOrderCard";
import { Column, Empty } from "./MerchantOrderColumns";
import type { Dispatch, SetStateAction } from "react";

type MerchantOrderBoardProps = {
  grouped: { incoming: Order[]; active: Order[]; done: Order[] };
  advance: (order: Order) => Promise<void>;
  setCancelModal: Dispatch<SetStateAction<Order | null>>;
  advancing: string | null;
  cancelling: string | null;
  newOrderIds: Set<string>;
  sym: string;
  merchantLogoUrl: string | null | undefined;
};

export function MerchantOrderBoard({
  grouped,
  advance,
  setCancelModal,
  advancing,
  cancelling,
  newOrderIds,
  sym,
  merchantLogoUrl,
}: MerchantOrderBoardProps) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-3">
      <Column title="Incoming" count={grouped.incoming.length} accent>
        {grouped.incoming.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            onAdvance={() => advance(o)}
            onCancel={() => setCancelModal(o)}
            advancing={advancing === o.id}
            cancelling={cancelling === o.id}
            isNew={newOrderIds.has(o.id)}
            sym={sym}
            merchantLogoUrl={merchantLogoUrl}
          />
        ))}
        {grouped.incoming.length === 0 && <Empty text="No new orders" />}
      </Column>

      <Column title="In progress" count={grouped.active.length}>
        {grouped.active.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            onAdvance={() => advance(o)}
            onCancel={o.status === "confirmed" ? () => setCancelModal(o) : undefined}
            advancing={advancing === o.id}
            cancelling={cancelling === o.id}
            isNew={false}
            sym={sym}
            merchantLogoUrl={merchantLogoUrl}
          />
        ))}
        {grouped.active.length === 0 && <Empty text="No orders in progress" />}
      </Column>

      <Column title="Completed today" count={grouped.done.length}>
        {grouped.done.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            advancing={false}
            cancelling={false}
            isNew={false}
            sym={sym}
            merchantLogoUrl={merchantLogoUrl}
          />
        ))}
        {grouped.done.length === 0 && <Empty text="No completed orders today" />}
      </Column>
    </div>
  );
}
