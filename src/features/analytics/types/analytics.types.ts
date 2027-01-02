interface DailyPoint {
  date: string;
  revenue: number;
  orders: number;
}
interface HourPoint {
  hour: number;
  count: number;
}
interface TopItem {
  name: string;
  total_qty: number;
  total_revenue: number;
}
interface TopCustomer {
  name: string;
  order_count: number;
  total_spent: number;
}

export interface AnalyticsData {
  period_days: number;
  total_revenue: number;
  total_orders: number;
  avg_order_value: number;
  today: { revenue: number; orders: number };
  yesterday: { revenue: number; orders: number };
  daily_revenue: DailyPoint[];
  hourly_velocity: HourPoint[];
  busiest_hours: HourPoint[];
  top_items: TopItem[];
  top_customers: TopCustomer[];
  orders_by_status: Record<string, number>;
  orders_by_fulfillment: Record<string, number>;
  orders_by_type: Record<string, number>;
  orders_by_source: Record<string, number>;
  orders_by_payment: { method: string; count: number; revenue: number }[];
  customers: {
    total_customers: number;
    new_customers: number;
    returning_customers: number;
    guest_orders: number;
  };
  weekly: {
    this_week: { revenue: number; orders: number };
    last_week: { revenue: number; orders: number };
  };
  loyalty: {
    active_members: number;
    points_issued: number;
    rewards_redeemed: number;
    punch_cards_redeemed: number;
  };
}
