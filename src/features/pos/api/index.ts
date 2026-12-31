import { apiUrl, djangoFetch, tokenStore } from "@/shared/lib/django-api-base";
import type { MenuOptionGroup, MenuSelection } from "@/shared/types/api.types";
import { staffHeaders, staffSession } from "@/shared/lib/staff-session";
import { posApiRoutes } from "./routes";

const headers = () => {
  const staff = staffSession.get();
  const bearer = tokenStore.getAccess();
  const authHeader = bearer ? `Bearer ${bearer}` : staff?.token ? `Staff ${staff.token}` : "";

  return {
    ...(authHeader ? { Authorization: authHeader } : {}),
    "Content-Type": "application/json",
    ...staffHeaders(),
  };
};

// ── Health ────────────────────────────────────────────────────────────────────
export const posWsToken = () =>
  djangoFetch<{ token: string; expires_in: number }>(apiUrl(posApiRoutes.wsToken), {
    headers: headers(),
  });

export const posHealth = () =>
  djangoFetch<{ status: string; server_time: string }>(apiUrl(posApiRoutes.health), {
    headers: headers(),
  });

// ── Auth ──────────────────────────────────────────────────────────────────────
export const posLogin = (email: string, password: string) =>
  djangoFetch<{
    access: string;
    refresh: string;
    merchant: {
      id: number;
      business_name: string;
      slug: string;
      logo_url: string;
      address?: string;
      phone?: string;
      tagline?: string;
      receipt_footer_text?: string;
      pos_enabled: boolean;
      offline_pos_enabled: boolean;
      shift_management_enabled: boolean;
      discounts_enabled: boolean;
      credit_accounts_enabled: boolean;
      receipt_printing_enabled: boolean;
    };
  }>(apiUrl(posApiRoutes.login), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

export const posAuthorizeDevice = (
  name: string,
  platform?: string,
  userAgent?: string,
  existingToken?: string,
) =>
  djangoFetch<{ device: PosDevice; device_token: string }>(apiUrl(posApiRoutes.authorizeDevice), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      name,
      platform: platform || "",
      user_agent: userAgent || "",
      device_token: existingToken || "",
    }),
  });

export const posBootstrap = (deviceId: string) =>
  djangoFetch<PosBootstrapResponse>(apiUrl(posApiRoutes.bootstrap), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ device_id: deviceId }),
  });

export const posDeviceBootstrap = (deviceId: string, deviceToken: string) =>
  djangoFetch<PosBootstrapResponse>(apiUrl(posApiRoutes.deviceBootstrap), {
    method: "GET",
    headers: {
      "X-Pos-Device-Id": deviceId,
      "X-Pos-Device-Token": deviceToken,
      "Content-Type": "application/json",
    },
  });

// ── Device ────────────────────────────────────────────────────────────────────
export const posVerifyDevice = (deviceId: string, deviceToken: string) =>
  djangoFetch<{ device: PosDevice }>(apiUrl(posApiRoutes.verifyDevice), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ device_id: deviceId, device_token: deviceToken }),
  });

// ── Workers ───────────────────────────────────────────────────────────────────
export const posListWorkers = () =>
  djangoFetch<ShiftWorker[]>(apiUrl(posApiRoutes.listWorkers), {
    headers: headers(),
  });

export const posCreateWorker = (data: {
  display_name: string;
  pin: string;
  role?: string;
  staff_code?: string;
  phone?: string;
  email?: string;
  is_active?: boolean;
  can_apply_discount?: boolean;
  can_process_refund?: boolean;
  can_close_shift?: boolean;
  can_view_reports?: boolean;
  permissions?: string[];
}) =>
  djangoFetch<ShiftWorker>(apiUrl(posApiRoutes.createWorker), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posUpdateWorker = (
  workerId: string,
  data: Partial<{
    display_name: string;
    role: string;
    staff_code: string;
    phone: string;
    email: string;
    pin: string;
    is_active: boolean;
    can_apply_discount: boolean;
    can_process_refund: boolean;
    can_close_shift: boolean;
    can_view_reports: boolean;
    permissions: string[];
  }>,
) =>
  djangoFetch<ShiftWorker>(apiUrl(posApiRoutes.updateWorker(workerId)), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posDeleteWorker = (workerId: string) =>
  djangoFetch<{ message?: string }>(apiUrl(posApiRoutes.deleteWorker(workerId)), {
    method: "DELETE",
    headers: headers(),
  });

export const posWorkerLogin = (workerIdOrStaffCode: string, pin: string, isStaffCode = false) => {
  const deviceId = localStorage.getItem("pos_device_id") || "";
  const deviceToken = localStorage.getItem("pos_device_token") || "";
  const payload = isStaffCode
    ? { staff_code: workerIdOrStaffCode, pin }
    : { worker_id: workerIdOrStaffCode, pin };

  return djangoFetch<{
    worker: ShiftWorker;
    token?: string;
    permissions?: string[];
    message: string;
  }>(apiUrl(posApiRoutes.workerLogin), {
    method: "POST",
    headers: {
      "X-Pos-Device-Id": deviceId,
      "X-Pos-Device-Token": deviceToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const posStaffLogin = (payload: {
  staff_code?: string;
  worker_id?: string;
  pin: string;
  store?: string;
  platform?: string;
}) => {
  const deviceId = localStorage.getItem("pos_device_id") || "";
  const deviceToken = localStorage.getItem("pos_device_token") || "";
  return djangoFetch<{
    token: string;
    worker: ShiftWorker;
    permissions: string[];
    merchant: {
      id: number;
      business_name: string;
      slug: string;
      logo_url: string;
      pos_enabled: boolean;
      currency_code: string;
      currency_symbol: string;
      discounts_enabled: boolean;
    };
    device?: PosDevice | null;
    device_token?: string | null;
    message: string;
  }>(apiUrl(posApiRoutes.staffLogin), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(deviceId ? { "X-Pos-Device-Id": deviceId } : {}),
      ...(deviceToken ? { "X-Pos-Device-Token": deviceToken } : {}),
    },
    body: JSON.stringify(payload),
  });
};

export const posWorkerLogout = (workerId: string) => {
  const deviceId = localStorage.getItem("pos_device_id") || "";
  const deviceToken = localStorage.getItem("pos_device_token") || "";
  return djangoFetch<{ message: string }>(apiUrl(posApiRoutes.workerLogout), {
    method: "POST",
    headers: {
      "X-Pos-Device-Id": deviceId,
      "X-Pos-Device-Token": deviceToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ worker_id: workerId }),
  });
};

// ── Shifts ────────────────────────────────────────────────────────────────────
export const posGetActiveShift = (deviceId: string) =>
  djangoFetch<{ shift: CashShift | null }>(apiUrl(posApiRoutes.activeShift(deviceId)), {
    headers: headers(),
  });

export const posGetLastClosedShift = (deviceId: string) =>
  djangoFetch<{ shift: CashShift | null }>(
    apiUrl(posApiRoutes.lastClosedShift(deviceId)),
    { headers: headers() },
  );

export const posOpenShift = (deviceId: string, workerId: string, openingCash: number) =>
  djangoFetch<CashShift>(apiUrl(posApiRoutes.openShift), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      device_id: deviceId,
      worker_id: workerId,
      opening_cash: openingCash,
    }),
  });

export const posCloseShift = (shiftId: string, workerId: string, closingCash: number) =>
  djangoFetch<CashShift>(apiUrl(posApiRoutes.closeShift), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      shift_id: shiftId,
      worker_id: workerId,
      closing_cash: closingCash,
    }),
  });

export interface ShiftSummary {
  total_sales: string;
  total_cash_sales: string;
  total_card_sales: string;
  total_other_sales: string;
  /** Every method used in the shift, e.g. cash, card, bank_qr, mobile_wallet. */
  payment_methods?: Array<{ method: string; count: number; amount: string }>;
  total_orders: number;
  opening_cash: string;
  cash_payouts: string;
  cash_payins: string;
}

export const posShiftSummary = (shiftId: string) =>
  djangoFetch<ShiftSummary>(apiUrl(posApiRoutes.shiftSummary(shiftId)), {
    headers: headers(),
  });

// ── Orders ────────────────────────────────────────────────────────────────────
export const posCreateOrder = (data: PosCreateOrderPayload) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.createOrder), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posAppendOrderItems = (orderUuid: string, data: PosCreateOrderPayload) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.appendOrder(orderUuid)), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posListOrders = (shiftId?: string) =>
  djangoFetch<PosOrder[]>(apiUrl(posApiRoutes.listOrders(shiftId ? `?shift_id=${shiftId}` : "")), {
    headers: headers(),
  });

export interface PosOrdersPage {
  results: PosOrder[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export const posListOrdersPaged = (
  page: number,
  pageSize = 20,
  q?: string,
  status?: string,
  paymentStatus?: string,
) => {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (q?.trim()) params.set("q", q.trim());
  if (status?.trim()) params.set("status", status.trim());
  if (paymentStatus?.trim()) params.set("payment_status", paymentStatus.trim());
  return djangoFetch<PosOrdersPage>(apiUrl(posApiRoutes.listOrdersPaged(params.toString())), {
    headers: headers(),
  });
};

export async function posGetSavedOrder(orderUuid: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: "1", page_size: "1", order_uuid: orderUuid });
  const { results } = await djangoFetch<PosOrdersPage>(
    apiUrl(posApiRoutes.listOrdersPaged(params.toString())),
    { headers: headers(), signal },
  );
  return results.find((order) => order.uuid === orderUuid);
}

export const posUpdateOrderStatus = (
  orderId: string,
  status: string,
  workerId?: string,
  deviceId?: string,
) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.updateOrderStatus), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      order_id: orderId,
      status,
      worker_id: workerId,
      device_id: deviceId,
    }),
  });

export interface PosTableStatusBill {
  id: number;
  uuid: string;
  order_number: string;
  status: string;
  payment_status: string;
  total_amount: string;
  item_count: number;
  opened_at: string;
  customer_name?: string | null;
}

export interface PosTableStatus {
  id: number;
  name: string;
  table_number: number;
  area_id: number | null;
  area_name: string;
  seats?: number;
  is_occupied: boolean;
  open_bill_count: number;
  bill: PosTableStatusBill | null;
}

export interface PosTableStatusesResponse {
  tables: PosTableStatus[];
}

export const posListTableStatuses = (signal?: AbortSignal) =>
  djangoFetch<PosTableStatusesResponse>(apiUrl(posApiRoutes.listTableStatuses), {
    headers: headers(),
    signal,
  });

export const posMoveOrderTable = (
  orderId: string | number,
  tableId: number,
  workerId?: string,
  deviceId?: string,
) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.moveOrderTable), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      order_id: String(orderId),
      table_id: tableId,
      worker_id: workerId,
      device_id: deviceId,
    }),
  });

/**
 * One line sent to the order endpoints. A normal line names a menu item; an
 * ad-hoc "custom" line (`is_custom`) carries its own name and manual price and
 * is only accepted from staff.
 */
export interface PosOrderItemPayload {
  menu_item_id?: number | null;
  quantity: number;
  /** Variant/modifier picks for this line. Required when the item has groups. */
  selections?: MenuSelection[];
  special_instructions?: string;
  /** Give this line free (needs the merchant setting, permission and PIN). */
  is_free?: boolean;
  /** Ad-hoc line with a manual price and no menu item (staff only). */
  is_custom?: boolean;
  /** The line's name; required when `is_custom`. */
  name?: string;
  /** The manual unit price; required when `is_custom`. */
  price?: number;
}

export const posAddItemsToOrder = (orderId: number, items: PosOrderItemPayload[]) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.addItemsToOrder(orderId)), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ items }),
  });

export const posAssignCustomerToOrder = (orderId: string, customerId: string) =>
  djangoFetch<{ message: string; points_earned: number }>(apiUrl(posApiRoutes.assignCustomerToOrder), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ order_id: orderId, customer_id: customerId }),
  });

// ── Payments ──────────────────────────────────────────────────────────────────
export const posCreatePayment = (data: PosCreatePaymentPayload) =>
  djangoFetch<PosPayment>(apiUrl(posApiRoutes.createPayment), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posCreateSplitPayment = (data: PosSplitPaymentPayload) =>
  djangoFetch<{
    payments: PosPayment[];
    total_paid: string;
    remaining: string;
    order_payment_status: string;
  }>(apiUrl(posApiRoutes.createSplitPayment), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Discounts ─────────────────────────────────────────────────────────────────
/** The bill as the server re-priced it after a change (money as strings). */
export interface PosBillPricing {
  subtotal: string;
  discount_total: string;
  taxable_total: string;
  tax_total: string;
  charge_total: string;
  grand_total: string;
  prices_include_tax: boolean;
  taxes?: Array<{ name: string; rate: string; amount: string }>;
}

export const posApplyDiscount = (data: PosApplyDiscountPayload) =>
  djangoFetch<PosDiscount & { pricing: PosBillPricing }>(apiUrl(posApiRoutes.applyDiscount), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posRemoveDiscount = (data: { order_id: string; worker_id: string }) =>
  djangoFetch<{ order_id: string; pricing: PosBillPricing }>(apiUrl(posApiRoutes.removeDiscount), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Changing a sent order ─────────────────────────────────────────────────────
/** Lower an item's quantity on an open, unpaid order (0 removes the line). */
export const posUpdateOrderItem = (data: {
  order_id: string;
  item_id: number;
  quantity: number;
  worker_id?: string;
  reason?: string;
}) =>
  djangoFetch<PosOrder>(apiUrl(posApiRoutes.updateOrderItem), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Free items ────────────────────────────────────────────────────────────────
/** Checks the setting, this employee's permission and the PIN before an item is marked free. */
export const posAuthorizeFreeItem = (data: { worker_id?: string; pin?: string }) =>
  djangoFetch<{ allowed: boolean; pin_required: boolean }>(apiUrl(posApiRoutes.authorizeFreeItem), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

/** Set, change or remove (empty pin) the PIN staff enter to give a free item. */
export const posSetFreeItemPin = (data: {
  pin: string;
  current_pin?: string;
  account_password?: string;
}) =>
  djangoFetch<{ free_item_pin_set: boolean }>(apiUrl(posApiRoutes.setFreeItemPin), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Debit Accounts (Prepaid / Wallet) ────────────────────────────────────────
export const posListDebitAccounts = () =>
  djangoFetch<DebitAccount[]>(apiUrl(posApiRoutes.listDebitAccounts), {
    headers: headers(),
  });

export const posCreateDebitAccount = (data: PosCreateDebitAccountPayload) =>
  djangoFetch<DebitAccount>(apiUrl(posApiRoutes.listDebitAccounts), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posDebitTopup = (data: PosDebitTopupPayload) =>
  djangoFetch<DebitTransaction>(apiUrl(posApiRoutes.debitTopup), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posDebitPurchase = (data: PosDebitPurchasePayload) =>
  djangoFetch<DebitTransaction>(apiUrl(posApiRoutes.debitPurchase), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posDebitAdjustment = (data: PosDebitAdjustmentPayload) =>
  djangoFetch<DebitTransaction>(apiUrl(posApiRoutes.debitAdjustment), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Receipt ───────────────────────────────────────────────────────────────────
export const posReceiptData = (orderId: string) =>
  djangoFetch<PosReceiptData>(apiUrl(posApiRoutes.receiptData(orderId)), {
    headers: headers(),
  });

// ── Settings ──────────────────────────────────────────────────────────────────
export const posGetSettings = () =>
  djangoFetch<PosSettings>(apiUrl(posApiRoutes.settings), {
    headers: headers(),
  });

export const posUpdateSettings = (data: Partial<PosSettings>) =>
  djangoFetch<PosSettings>(apiUrl(posApiRoutes.updateSettings), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Menu snapshot ─────────────────────────────────────────────────────────────
export const posMenuSnapshot = () =>
  djangoFetch<PosMenuSnapshot>(apiUrl(posApiRoutes.menuSnapshot), {
    headers: headers(),
  });

// ── Z-Report (End of Day) ────────────────────────────────────────────────────
export const posZReport = (params?: { shift_id?: string; date?: string }) => {
  const qs = new URLSearchParams();
  if (params?.shift_id) qs.set("shift_id", params.shift_id);
  if (params?.date) qs.set("date", params.date);
  const query = qs.toString();
  return djangoFetch<PosZReportData>(apiUrl(posApiRoutes.zReport(query ? `?${query}` : "")), {
    headers: headers(),
  });
};

// ── Credit Accounts ─────────────────────────────────────────────────────────
export const posListCreditAccounts = () =>
  djangoFetch<CreditAccount[]>(apiUrl(posApiRoutes.listCreditAccounts), {
    headers: headers(),
  });

export const posCreateCreditAccount = (data: PosCreateCreditAccountPayload) =>
  djangoFetch<CreditAccount>(apiUrl(posApiRoutes.listCreditAccounts), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posCreditSale = (data: PosCreditSalePayload) =>
  djangoFetch<CreditTransaction>(apiUrl(posApiRoutes.creditSale), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posCreditRepayment = (data: PosCreditRepaymentPayload) =>
  djangoFetch<CreditTransaction>(apiUrl(posApiRoutes.creditRepayment), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

// ── Staff Daily Report ──────────────────────────────────────────────────────
export const posStaffDailyReport = (params?: { date?: string; worker_id?: string }) => {
  const qs = new URLSearchParams();
  if (params?.date) qs.set("date", params.date);
  if (params?.worker_id) qs.set("worker_id", params.worker_id);
  const query = qs.toString();
  return djangoFetch<PosStaffDailyReportData>(
    apiUrl(posApiRoutes.staffDailyReport(query ? `?${query}` : "")),
    { headers: headers() },
  );
};

// ── Types ─────────────────────────────────────────────────────────────────────
export interface PosDevice {
  id: string;
  name: string;
  platform: string;
  user_agent: string;
  last_seen_at: string | null;
  last_sync_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShiftWorker {
  id: string;
  display_name: string;
  staff_code?: string;
  phone?: string;
  email?: string;
  role: string;
  is_active: boolean;
  is_deleted?: boolean;
  can_apply_discount: boolean;
  can_process_refund: boolean;
  can_close_shift: boolean;
  can_view_reports: boolean;
  /** Role and what it allows (server-authoritative; flags above mirror it). */
  staff_role?: number | null;
  role_name?: string;
  permissions?: string[];
  /** Dining areas this employee works in; null/undefined = all areas. */
  area_ids?: number[] | null;
}

export interface CashShift {
  id: string;
  device: string;
  opened_by: string;
  opened_by_name: string;
  closed_by: string | null;
  closed_by_name: string | null;
  opening_cash: string;
  expected_cash: string;
  closing_cash: string | null;
  cash_difference: string | null;
  total_sales: string;
  total_cash_sales: string;
  total_card_sales: string;
  total_other_sales: string;
  total_orders: number;
  status: string;
  opened_at: string;
  closed_at: string | null;
  sync_status: string;
  version: number;
}

export interface PosOrder {
  id: number;
  uuid: string;
  customer: number | null;
  customer_name: string | null;
  /** Phone on the linked customer account (null for walk-in / offline). */
  customer_phone?: string | null;
  merchant: number;
  merchant_id: number;
  merchant_name: string;
  status: string;
  order_type: string;
  source: string;
  fulfillment_type: string;
  subtotal: string;
  discount_type: string;
  discount_value: string;
  discount_amount: string;
  tax_amount: string;
  tax_breakdown: TaxBreakdownEntry[];
  service_charge: string;
  total_amount: string;
  points_earned: number;
  payment_status: string;
  payment_method: string;
  notes: string;
  items: Array<{
    id: number;
    menu_item: number | null;
    name: string;
    price: string;
    quantity: number;
    subtotal: string;
    special_instructions?: string;
    /** Variant/modifier picks as snapshotted on the order line. */
    options?: Array<{ group_name: string; option_name: string; kind?: string }>;
    /** Given free by staff (charged nothing). */
    is_complimentary?: boolean;
    complimentary_value?: string;
    /** Added by an offer; cannot be edited on its own. */
    is_promotion_reward?: boolean;
    /** Ad-hoc staff line with a manual price; not linked to the menu catalog. */
    is_custom?: boolean;
  }>;
  cancellation_reason: string;
  cancelled_by: string;
  /** Order-creation/add-on events captured as kitchen tickets; newest last. */
  kots?: KitchenOrderTicketSnapshot[];
  kot_number: number | null;
  table_id: number | null;
  table_name_snapshot: string;
  table_number_snapshot: number | null;
  processed_by_worker: string | null;
  worker_name: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface PosPayment {
  id: string;
  order: string;
  shift: string | null;
  worker: string;
  worker_name: string | null;
  device: string;
  payment_method: string;
  amount: string;
  status: string;
  external_reference: string;
  change_amount: string;
  client_mutation_id: string;
  client_created_at: string;
  created_at: string;
  sync_status: string;
}

export interface PosDiscount {
  id: string;
  order: string;
  worker: string;
  worker_name: string | null;
  discount_type: string;
  discount_value: string;
  discount_amount: string;
  reason: string;
  authorized_by: string | null;
  authorized_by_name: string | null;
  created_at: string;
}

export interface KitchenOrderTicketSnapshot {
  id: number;
  uuid: string;
  kot_number: number;
  status: string;
  notes?: string;
  table_name_snapshot?: string;
  table_number_snapshot?: number | null;
  customer_name_snapshot?: string;
  fulfillment_type_snapshot?: string;
  /** Serialized by the Django `KitchenOrderTicketSerializer` under `items`. */
  items?: Array<{
    name: string;
    quantity: number;
    special_instructions?: string;
    options?: Array<{ group_name: string; option_name: string; kind?: string }>;
  }>;
  /** Older/offline snapshots stored the same lines under `items_data`. */
  items_data?: Array<{
    name: string;
    quantity: number;
    special_instructions?: string;
    options?: Array<{ group_name: string; option_name: string; kind?: string }>;
  }>;
  created_at: string;
}

export interface PosReceiptData {
  type: "bill" | "receipt";
  order_id: number;
  order_uuid: string;
  order_number: string;
  kot_number: number | null;
  kots?: KitchenOrderTicketSnapshot[];
  dining_session_id?: string | null;
  status: string;
  source: string;
  created_at: string | null;
  client_created_at: string | null;
  merchant: {
    id: number;
    name: string;
    address: string;
    phone: string;
    logo_url: string;
    gst_number?: string;
    /** Store tagline (MerchantProfile.description), shown under the store name. */
    tagline?: string;
    /** Merchant-configured custom message, printed at the bottom center. */
    footer_text?: string;
  };
  table: { name: string; number: number } | null;
  fulfillment_type: string;
  customer_name: string | null;
  worker_name: string | null;
  items: Array<{
    name: string;
    price: string;
    list_unit_price?: string | null;
    quantity: number;
    subtotal: string;
    discount_amount?: string;
    tax_amount?: string;
    line_total?: string;
    tax_class?: string;
    special_instructions?: string;
    /** Ad-hoc staff line with a manual price; not linked to the menu catalog. */
    is_custom?: boolean;
    options?: Array<{ group_name: string; option_name: string; kind: string }>;
  }>;
  subtotal: string;
  /** Subtotal before menu-item (catalog) discounts; equals `subtotal` when none. */
  list_subtotal?: string;
  /** Saving from menu-item discounts, shown as its own bill line. */
  item_discount_total?: string;
  notes?: string;
  discounts: Array<{
    kind?: string;
    label?: string;
    type: string;
    value: string;
    amount: string;
    eligible?: boolean;
    reason: string;
    authorized_by: string | null;
  }>;
  discount_amount: string;
  taxable_amount?: string;
  tax_amount: string;
  tax_breakdown: TaxBreakdownEntry[];
  prices_include_tax?: boolean;
  service_charge: string;
  charges?: Array<{
    kind: string;
    label: string;
    amount: string;
    taxable: boolean;
    tax_amount: string;
  }>;
  total_amount: string;
  currency_code?: string;
  currency_symbol?: string;
  payments: Array<{
    method: string;
    amount: string;
    status: string;
    external_reference: string;
    change_amount: string;
    created_at: string | null;
  }>;
  total_paid: string;
  change: string;
  payment_status: string;
  payment_method: string;
  is_offline_receipt: boolean;
  sync_status: string;
}

/** One tax line on an order: exact decimal strings on priced orders, numbers on older ones. */
export interface TaxBreakdownEntry {
  name: string;
  rate: number | string;
  amount: number | string;
}

export interface TaxComponent {
  name: string;
  rate: number;
}

export interface PosPaymentMethodOption {
  key: string;
  label: string;
  /** UI hint only: a reference is never enforced. */
  requires_reference: boolean;
  is_qr: boolean;
}

export interface PosPaymentQr {
  id?: string;
  url: string;
  name: string;
  instructions: string;
  account_name?: string | null;
}

export interface PosSettings {
  pos_enabled: boolean;
  offline_pos_enabled: boolean;
  credit_accounts_enabled: boolean;
  debit_accounts_enabled: boolean;
  discounts_enabled: boolean;
  shift_management_enabled: boolean;
  receipt_printing_enabled: boolean;
  /** Merchant master switch; read-only from the POS. */
  notification_sound_enabled?: boolean;
  max_worker_discount_percent: string;
  manager_approval_threshold: string;
  offline_discounts_allowed: boolean;
  offline_credit_allowed: boolean;
  /** Merchant setting: staff may give free items. */
  free_items_enabled?: boolean;
  /** True when the merchant set a PIN that must be entered to give a free item. */
  free_item_pin_set?: boolean;
  /** Merchant's payment QR image for QR payments; "" when not configured. */
  payment_qr_url?: string;
  tax_enabled: boolean;
  tax_rate_percent: string;
  /** How tax is calculated; set by Zentro per jurisdiction ("legacy" | "exclusive" | "inclusive"). */
  tax_policy?: string;
  service_charge_percent?: string;
  service_charge_dine_in_only?: boolean;
  currency_code: string;
  currency_symbol: string;
  gst_number?: string;
  tax_components: TaxComponent[];
  accepted_payment_methods: string[];
  /** Only the tenders this merchant actually offers, already QR-filtered. */
  payment_methods: PosPaymentMethodOption[];
  /** All configured QRs; staff choose which one to show on the payment sheet. */
  payment_qrs?: PosPaymentQr[];
  /** First configured QR, kept for older cached POS data and clients. */
  payment_qr: PosPaymentQr | null;
}

export interface PosMenuSnapshot {
  merchant_id: number;
  merchant_name: string;
  snapshot_at: string;
  total_items: number;
  categories: Record<
    string,
    Array<{
      id: number;
      name: string;
      description: string;
      price: string;
      discount_type?: "none" | "percentage" | "fixed";
      discount_value?: string | null;
      discount_source?: "manual" | "special";
      discount_price?: string | null;
      discount_amount?: string | null;
      tax_class?: string;
      image_url: string;
      category: string;
      is_available: boolean;
      is_featured: boolean;
      loyalty_reward: boolean;
      points_per_item: number;
      emoji: string;
      updated_at?: string | null;
      /** Variant/modifier groups, same shape as the public catalog. */
      groups?: MenuOptionGroup[];
    }>
  >;
}

export interface PosTable {
  id: number;
  name: string;
  table_number: number;
  public_token: string;
  /** Dining area (where customers sit). Older servers may not send these. */
  seats?: number;
  area_id?: number | null;
  area_name?: string;
}

export interface PosBootstrapResponse {
  merchant: {
    id: number;
    business_name: string;
    slug: string;
    logo_url: string;
    gst_number?: string;
    address?: string;
    phone?: string;
    tagline?: string;
    receipt_footer_text?: string;
  };
  device: PosDevice;
  workers: ShiftWorker[];
  menu: PosMenuSnapshot;
  tables: PosTable[];
  active_shift: CashShift | null;
  pos_settings: PosSettings;
  recent_orders: PosOrder[];
  incoming_orders: PosOrder[];
}

export interface PosCreateOrderPayload {
  merchant_id: number;
  items: PosOrderItemPayload[];
  notes?: string;
  fulfillment_type?: string;
  table_id?: number | null;
  customer_id?: number | null;
  /** PIN for free items / a Staff Free order, when the merchant set one. */
  free_item_pin?: string;
  order_type?: string;
  source?: string;
  shift_id?: string;
  worker_id?: string;
  device_id?: string;
  client_mutation_id?: string;
}

export interface PosCreatePaymentPayload {
  order_id: string;
  expected_order_version?: number;
  shift_id: string;
  worker_id: string;
  device_id: string;
  payment_method: string;
  amount: number;
  external_reference?: string;
  change_amount?: number;
  debit_account_id?: string;
  client_mutation_id: string;
}

export interface PosSplitPaymentPayload {
  order_id: string;
  expected_order_version?: number;
  shift_id: string;
  worker_id: string;
  device_id: string;
  payments: Array<{
    payment_method: string;
    amount: number;
    external_reference?: string;
    client_mutation_id?: string;
  }>;
  change_amount?: number;
  client_mutation_id?: string;
  client_created_at?: string;
}

export interface PosApplyDiscountPayload {
  order_id: string;
  worker_id: string;
  discount_type: "fixed" | "percentage";
  discount_value: number;
  reason?: string;
  authorized_by_worker_id?: string;
  source?: string;
  /** Restrict the discount to these order lines; omit for the whole order. */
  order_item_ids?: number[];
}

// ── Debit (Prepaid / Wallet) ─────────────────────────────────────────────────

export interface DebitAccount {
  id: string;
  customer: number | null;
  contact_name: string;
  contact_phone: string;
  balance: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DebitTransaction {
  id: string;
  account: string;
  order: string | null;
  worker: string;
  transaction_type: "topup" | "purchase" | "refund" | "adjustment";
  amount: string;
  balance_before: string;
  balance_after: string;
  note: string;
  created_at: string;
  sync_status: string;
}

export interface PosDebitTopupPayload {
  account_id: string;
  worker_id: string;
  device_id: string;
  amount: number;
  client_mutation_id: string;
  note?: string;
}

export interface PosDebitPurchasePayload {
  account_id: string;
  order_id: string;
  worker_id: string;
  device_id: string;
  shift_id?: string;
  amount: number;
  client_mutation_id: string;
  note?: string;
}

export interface PosDebitAdjustmentPayload {
  account_id: string;
  worker_id: string;
  amount: number;
  client_mutation_id: string;
  note?: string;
}

export interface PosCreateDebitAccountPayload {
  contact_name: string;
  contact_phone: string;
  initial_balance?: number;
}

// ── Credit Accounts ─────────────────────────────────────────────────────────

export interface CreditAccount {
  id: string;
  customer: number | null;
  contact_name: string;
  contact_phone: string;
  credit_limit: string;
  current_balance: string;
  available_credit: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreditTransaction {
  id: string;
  account: string;
  order: string | null;
  worker: string | null;
  transaction_type: "sale" | "repayment" | "adjustment";
  amount: string;
  balance_before: string;
  balance_after: string;
  note: string;
  created_at: string;
}

export interface PosCreditSalePayload {
  account_id: string;
  order_id: string;
  worker_id: string;
  amount: number;
  note?: string;
}

export interface PosCreditRepaymentPayload {
  account_id: string;
  worker_id: string;
  amount: number;
  payment_method?: string;
  note?: string;
}

export interface PosCreateCreditAccountPayload {
  contact_name: string;
  contact_phone: string;
  credit_limit: number;
}

// ── Staff Daily Report ──────────────────────────────────────────────────────

export interface PosStaffDailyReportData {
  date: string;
  staff: Array<{
    worker_id: string;
    worker_name: string;
    order_count: number;
    payment_count: number;
    total_revenue: string;
    cash_amount: string;
    card_amount: string;
    qr_amount?: string;
    digital_amount?: string;
    credit_amount: string;
    other_amount: string;
    total_discount: string;
    items_sold: number;
  }>;
  totals: {
    total_revenue: string;
    total_orders: number;
    total_payments: number;
    total_items_sold: number;
    total_discount: string;
  };
}

// ── Z-Report ─────────────────────────────────────────────────────────────────

export interface PosZReportData {
  report_label: string;
  generated_at: string;
  merchant: {
    name: string;
    address: string;
    phone: string;
    logo_url: string;
    tagline?: string;
    footer_text?: string;
  };
  shifts: Array<{
    id: string;
    opened_by: string;
    closed_by: string | null;
    opening_cash: string;
    closing_cash: string | null;
    expected_cash: string;
    cash_difference: string | null;
    total_cash_sales: string;
    total_card_sales: string;
    total_other_sales: string;
    total_sales: string;
    total_orders: number;
    status: string;
    opened_at: string | null;
    closed_at: string | null;
  }>;
  total_orders: number;
  total_revenue: string;
  total_discount_amount: string;
  total_tax: string;
  total_service_charge: string;
  total_payments: string;
  total_change_given: string;
  payment_methods: Array<{
    method: string;
    count: number;
    amount: string;
    change: string;
  }>;
  order_status_breakdown: Array<{
    status: string;
    count: number;
  }>;
  fulfillment_breakdown: Array<{
    type: string;
    count: number;
  }>;
  top_selling_items: Array<{
    name: string;
    quantity_sold: number;
    revenue: string;
  }>;
  discounts_applied: number;
  total_discounts_value: string;
  cash_summary: {
    total_cash_in: string;
    total_cash_out_change: string;
    total_expected_cash: string;
    total_actual_cash: string;
    total_difference: string;
    total_payouts: string;
    total_payins: string;
  };
  credit_summary: {
    sales: string;
    repayments: string;
  };
  debit_summary: {
    purchases: string;
    topups: string;
  };
  refund_total: string;
  refund_count: number;
  staff_breakdown: Array<{
    worker_id: string;
    worker_name: string;
    order_count: number;
    payment_count: number;
    total_revenue: string;
    total_change: string;
    cash_amount: string;
    card_amount: string;
    other_amount: string;
  }>;
}

// ── Customer Search (Phase 26) ─────────────────────────────────────────────

export const posSearchCustomers = (query: string, signal?: AbortSignal) =>
  djangoFetch<PosCustomer[]>(apiUrl(posApiRoutes.searchCustomers(encodeURIComponent(query))), {
    headers: headers(),
    signal,
  });

export interface PosCreateCustomerPayload {
  full_name: string;
  phone?: string;
  email?: string;
}

export const posCreateCustomer = (data: PosCreateCustomerPayload) =>
  djangoFetch<PosCustomer>(apiUrl(posApiRoutes.createCustomer), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export interface PosCustomer {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  transfer_code: string;
  membership_number: string;
  loyalty_points: number;
  tier: string;
  total_orders: number;
}

// ── Refund (Phase 27) ──────────────────────────────────────────────────────

export const posProcessRefund = (data: PosRefundPayload) =>
  djangoFetch<{
    message: string;
    refund_payment_id: string;
    refund_amount: string;
    order_status: string;
  }>(apiUrl(posApiRoutes.processRefund), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export interface PosRefundPayload {
  order_id: string;
  worker_id: string;
  reason: string;
  amount?: number;
  refund_method?: string;
}

// ── Conflict Resolution (Phase 30) ─────────────────────────────────────────

export const posListConflicts = () =>
  djangoFetch<PosConflicts>(apiUrl(posApiRoutes.listConflicts), {
    headers: headers(),
  });

export const posResolveConflict = (data: PosResolveConflictPayload) =>
  djangoFetch<{ message: string }>(apiUrl(posApiRoutes.resolveConflict), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posClearMutations = (mutationIds?: number[]) =>
  djangoFetch<{ message: string; count: number }>(apiUrl(posApiRoutes.clearMutations), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(mutationIds ? { mutation_ids: mutationIds } : {}),
  });

export interface PosConflicts {
  orders: Array<{
    id: number;
    uuid: string;
    status: string;
    total_amount: string;
    version: number;
    sync_status: string;
    created_at: string | null;
  }>;
  payments: Array<{
    id: string;
    order: string;
    payment_method: string;
    amount: string;
    status: string;
    sync_status: string;
    created_at: string | null;
  }>;
  mutations: Array<{
    id: number;
    client_mutation_id: string;
    entity_type: string;
    operation: string;
    server_object_id: string | null;
    processed_at: string | null;
  }>;
}

export interface PosResolveConflictPayload {
  entity_type: "order" | "payment";
  entity_id: string;
  resolution: "keep_server" | "keep_client" | "merge";
  client_data?: Record<string, unknown>;
}

// ── Table QR (Phase 28) — Public ───────────────────────────────────────────

export const posTableMenu = (token: string) =>
  djangoFetch<PosTableMenu>(apiUrl(posApiRoutes.tableMenu(token)), {});

export interface PosTableOption {
  id: number;
  name: string;
  price: string | null;
  price_delta: string | null;
  is_default: boolean;
}

export interface PosTableGroup {
  id: number;
  name: string;
  kind: "variant" | "modifier";
  required: boolean;
  min_select: number;
  max_select: number;
  options: PosTableOption[];
}

export const posTableOrder = (
  token: string,
  data: {
    items: Array<{
      menu_item_id: number;
      quantity: number;
      selections?: Array<{ group_id: number | string; option_id: number | string }>;
      special_instructions?: string;
    }>;
    notes?: string;
    customer_name?: string;
  },
) =>
  djangoFetch<{ message: string; order_id: number; table: string; total: string }>(
    apiUrl(posApiRoutes.tableOrder(token)),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

export interface PosTableMenu {
  table: { id: number; name: string; table_number: number };
  merchant: { name: string; logo_url: string };
  categories: Record<
    string,
    Array<{
      id: number;
      name: string;
      description: string;
      price: string;
      image_url: string;
      category: string;
      emoji: string;
      is_featured: boolean;
      discount_type?: "none" | "percentage" | "fixed";
      discount_value?: string | null;
      discount_price?: string | null;
      discount_amount?: string | null;
      groups: PosTableGroup[];
    }>
  >;
}

// ── Notifications (Phase 31) ──────────────────────────────────────────────

export const posNotifications = () =>
  djangoFetch<PosNotification[]>(apiUrl(posApiRoutes.notifications), {
    headers: headers(),
  });

export const posMarkNotificationRead = (id: number) =>
  djangoFetch<{ message: string }>(apiUrl(posApiRoutes.markNotificationRead(id)), {
    method: "POST",
    headers: headers(),
  });

export interface PosNotification {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string | null;
}

// ── Staff Scheduling (Phase 31+) ──────────────────────────────────────────

export const posListSchedules = (week?: string) =>
  djangoFetch<PosStaffSchedule[]>(apiUrl(posApiRoutes.listSchedules(week ? `?week=${week}` : "")), {
    headers: headers(),
  });

export const posCreateSchedule = (data: PosCreateSchedulePayload) =>
  djangoFetch<PosStaffSchedule>(apiUrl(posApiRoutes.createSchedule), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posDeleteSchedule = (id: number) =>
  djangoFetch<{ message: string }>(apiUrl(posApiRoutes.deleteSchedule(id)), {
    method: "DELETE",
    headers: headers(),
  });

// ── Cash Movements (Pay-in / Pay-out / Cash Drop) ──────────────────────────

export const posCreateCashMovement = (data: PosCashMovementPayload) =>
  djangoFetch<PosCashMovement>(apiUrl(posApiRoutes.createCashMovement), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });

export const posListCashMovements = (shiftId?: string) =>
  djangoFetch<PosCashMovement[]>(
    apiUrl(posApiRoutes.listCashMovements(shiftId ? `?shift_id=${shiftId}` : "")),
    { headers: headers() },
  );

export interface PosStaffSchedule {
  id: number;
  worker_id: string;
  worker_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  role: string;
  status: string;
  notes: string;
}

export interface PosCreateSchedulePayload {
  worker_id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  role?: string;
  notes?: string;
}

// ── Cash Movements ─────────────────────────────────────────────────────────

export interface PosCashMovement {
  id: string;
  shift: string;
  worker: string;
  worker_name: string | null;
  movement_type: "payout" | "payin" | "cashdrop";
  amount: string;
  reason: string;
  created_at: string;
}

export interface PosCashMovementPayload {
  shift_id: string;
  worker_id: string;
  movement_type: "payout" | "payin" | "cashdrop";
  amount: number;
  reason?: string;
}

// ── POS Inventory / Minus Stock ──────────────────────────────────────────

export interface PosInventoryProduct {
  id: number;
  inventory_item_id: number;
  name: string;
  sku: string;
  category: string;
  unit: string;
  available_stock: number;
  location_id: number | null;
  location_name: string;
  menu_item_ids: number[];
}

export interface PosMinusStockPayload {
  inventory_item_id?: number;
  menu_item_id?: number;
  quantity: number;
  reason?: string;
  note?: string;
  order_id?: number;
  location_id?: number;
  idempotency_key?: string;
}

export interface PosMinusStockResult {
  success: boolean;
  already_processed?: boolean;
  inventory_item_id: number;
  item_name: string;
  deducted_quantity: string;
  balance_before: string;
  balance_after: string;
  available_stock: number;
  unit: string;
  location_name: string;
  movement_id: number;
}

export const posGetInventoryProducts = () =>
  djangoFetch<PosInventoryProduct[]>(apiUrl(posApiRoutes.inventoryProducts), {
    headers: headers(),
  });

export const posMinusStock = (data: PosMinusStockPayload) =>
  djangoFetch<PosMinusStockResult>(apiUrl(posApiRoutes.minusStock), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(data),
  });
