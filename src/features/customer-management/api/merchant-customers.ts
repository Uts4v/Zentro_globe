import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import { customerManagementApiRoutes } from "./routes";

export interface MerchantCustomer {
  membership_id: number;
  membership_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  points_balance: number;
  lifetime_points: number;
  tier: string;
  order_count: number;
  total_spent: number;
  joined_at: string;
  status: string;
  last_active_at: string | null;
}

export const merchantCustomersApi = {
  list: async (): Promise<MerchantCustomer[]> => {
    return djangoFetch<MerchantCustomer[]>(apiUrl(customerManagementApiRoutes.merchantCustomers), {
      headers: authHeaders(),
    });
  },
};
