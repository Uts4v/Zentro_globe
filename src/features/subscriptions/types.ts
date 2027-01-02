export type BillingCycle = "monthly" | "quarterly" | "yearly";

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "suspended" | "cancelled";

export interface SubscriptionEntitlements {
  has_subscription: boolean;
  subscription_id?: number;
  plan_code: string;
  plan_name: string;
  market_code: string;
  currency_code?: string;
  currency_symbol?: string;
  billing_cycle: BillingCycle;
  status: SubscriptionStatus;
  is_locked: boolean;
  in_grace_period: boolean;
  trial_started_at?: string | null;
  trial_ends_at?: string | null;
  trial_total_days?: number;
  current_period_end?: string | null;
  grace_period_ends_at?: string | null;
  days_remaining: number | null;
  grace_days_remaining: number | null;
  cancel_at_period_end?: boolean;
  scheduled_plan_code?: string | null;
  scheduled_plan_name?: string | null;
  scheduled_billing_cycle?: BillingCycle | null;
  features: {
    qr_app_storefront_orders: boolean;
    menu_pdf_specials: boolean;
    tables_preparation: boolean;
    inventory: boolean;
    analytics_reports_accounts: boolean;
    customers_loyalty_offers: boolean;
    brand_team_settings: boolean;
    bill_generation_printing: boolean;
    pos_order_screen_discounts: boolean;
    cash_shifts_pos_reports: boolean;
    staff_schedule_sync_offline: boolean;
    pos_billing: boolean;
  };
  limits: {
    max_staff_logins: number;
    active_staff_count: number;
    staff_slots_remaining: number;
    unlimited_tables: boolean;
    unlimited_menu_items: boolean;
  };
  ai: {
    enabled: boolean;
    monthly_limit: number;
    used_this_month: number;
    remaining_this_month: number;
    addon_monthly_price: string;
    currency_code: string;
    expires_at?: string | null;
  };
  ird: {
    pos_blocked_by_ird: boolean;
    pos_self_serve_allowed: boolean;
    has_override: boolean;
    notice: string;
  };
  is_additional_branch: boolean;
  setup_fee_paid?: boolean;
  launch_offer_applied?: boolean;
  launch_offer_slot_number?: number | null;
  is_grandfathered?: boolean;
}

export interface PlanPriceEntry {
  id: number;
  plan_code: string;
  billing_cycle: BillingCycle;
  cycle_months: number;
  amount: string;
  launch_year_one_amount: string | null;
  monthly_equivalent: string;
  is_recommended: boolean;
}

export interface SubscriptionPlanInfo {
  id: number;
  code: string;
  name: string;
  tagline: string;
  description: string;
  display_order: number;
  max_staff_logins: number;
  unlimited_tables: boolean;
  unlimited_menu_items: boolean;
  includes_pos: boolean;
  features: SubscriptionEntitlements["features"];
}

export interface PaymentProviderOption {
  code: string;
  label: string;
  mode: "manual_verification" | "hosted_checkout";
  configured: boolean;
  instructions: string;
  account_details: Record<string, unknown>;
}

export interface MarketPricingInfo {
  id: number;
  market_code: string;
  market_name: string;
  currency_code: string;
  currency_symbol: string;
  tax_label: string;
  tax_rate_percent: string;
  tax_handled_externally: boolean;
  branch_discount_percent: string;
  setup_fee_amount: string;
  setup_fee_waived_on_yearly: boolean;
  trial_days: number;
  grace_period_days: number;
  ai_addon_monthly_price: string;
  ai_monthly_request_limit: number;
  launch_offer_enabled: boolean;
  launch_offer_quota: number;
  launch_slots_used: number;
  launch_slots_remaining: number;
  launch_offer_terms: string;
  pos_requires_regulatory_approval: boolean;
  pos_regulatory_approved: boolean;
  pos_self_serve_allowed: boolean;
  pos_regulatory_notice: string;
  push_yearly_billing: boolean;
  yearly_billing_note: string;
  providers: PaymentProviderOption[];
  prices: PlanPriceEntry[];
}

export interface SubscriptionQuote {
  plan_code: string;
  plan_name: string;
  market_code: string;
  market_name: string;
  billing_cycle: BillingCycle;
  cycle_months: number;
  currency_code: string;
  currency_symbol: string;
  payment_type: string;
  include_ai_addon: boolean;
  is_additional_branch: boolean;
  branch_discount_percent: string;
  base_plan_amount: string;
  launch_offer_applied: boolean;
  launch_slots_remaining: number;
  launch_discount_amount: string;
  branch_discount_amount: string;
  setup_fee_amount: string;
  setup_fee_waived: boolean;
  ai_addon_amount: string;
  proration_credit_amount: string;
  subtotal_amount: string;
  tax_label: string;
  tax_rate_percent: string;
  tax_handled_externally: boolean;
  tax_amount: string;
  total_amount: string;
  renewal_disclosure: string;
  ird_blocked: boolean;
  ird_notice: string;
  warnings: string[];
}

export interface SubscriptionPaymentRecord {
  id: string;
  invoice_number: string;
  merchant_id: number;
  merchant_name: string;
  target_plan_code: string;
  target_plan_name: string;
  market_code: string;
  target_billing_cycle: BillingCycle;
  include_ai_addon: boolean;
  payment_type: string;
  provider: string;
  status: "pending" | "submitted" | "verified" | "rejected" | "refunded" | "expired";
  currency_code: string;
  base_plan_amount: string;
  branch_discount_amount: string;
  launch_discount_amount: string;
  setup_fee_amount: string;
  ai_addon_amount: string;
  proration_credit_amount: string;
  subtotal_amount: string;
  tax_label: string;
  tax_rate_percent: string;
  tax_amount: string;
  total_amount: string;
  apply_launch_offer: boolean;
  launch_terms_acknowledged: boolean;
  external_reference: string;
  proof_url: string;
  payer_note: string;
  provider_checkout_url: string;
  verified_at: string | null;
  rejection_reason: string;
  created_at: string;
}

export interface SubscriptionEventRecord {
  id: number;
  event_type: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface MySubscriptionResponse {
  entitlements: SubscriptionEntitlements;
  market_code: string;
  payments: SubscriptionPaymentRecord[];
  events: SubscriptionEventRecord[];
  catalog: {
    plans: SubscriptionPlanInfo[];
    markets: MarketPricingInfo[];
  };
}
