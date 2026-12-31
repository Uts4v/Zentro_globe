import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Order } from "@/shared/types/api.types";
import {
  customerKeys,
  useCancelOrder,
  useCustomerOrders as useCustomerOrdersQuery,
} from "@/features/customer-management/hooks/useCustomerData";

type OrdersUpdater = Order[] | ((previous: Order[]) => Order[]);

export function useCustomerOrders() {
  const query = useCustomerOrdersQuery();
  const cancelMutation = useCancelOrder();
  const queryClient = useQueryClient();
  const [localError, setLocalError] = useState("");

  const setOrders = useCallback(
    (updater: OrdersUpdater) => {
      queryClient.setQueryData<Order[]>(customerKeys.orders(), (previous = []) =>
        typeof updater === "function" ? updater(previous) : updater,
      );
    },
    [queryClient],
  );

  const queryError = query.error instanceof Error && query.error.message ? query.error.message : "";

  return {
    orders: query.data ?? [],
    setOrders,
    loading: query.isLoading,
    error: localError || queryError,
    setError: setLocalError,
    cancelOrder: cancelMutation.mutateAsync,
  };
}
