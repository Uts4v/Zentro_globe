import { useEffect, useState } from "react";
import type { Order } from "@/shared/types/api.types";
import { orderApi } from "../api/orders";

export function useCustomerOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await orderApi.myOrders();
      setOrders(data);
    } catch (e: unknown) {
      setError((e as { message: string }).message);
    } finally {
      setLoading(false);
    }
  }

  return { orders, setOrders, loading, error, setError };
}
