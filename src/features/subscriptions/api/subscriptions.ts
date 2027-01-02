import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders } from "@/shared/lib/auth";
import type {
  BillingCycle,
  MarketPricingInfo,
  MySubscriptionResponse,
  SubscriptionEntitlements,
  SubscriptionPaymentRecord,
  SubscriptionPlanInfo,
  SubscriptionQuote,
} from "../types";

export const subscriptionsApi = {
  getCatalog: () =>
    djangoFetch<{ plans: SubscriptionPlanInfo[]; markets: MarketPricingInfo[] }>(
      apiUrl("/subscriptions/catalog/"),
    ),

  getMe: () =>
    djangoFetch<MySubscriptionResponse>(apiUrl("/subscriptions/me/"), {
      headers: djangoHeaders(),
    }),

  quote: (payload: {
    plan_code: string;
    billing_cycle: BillingCycle;
    market_code?: string;
    include_ai_addon?: boolean;
    apply_launch_offer?: boolean;
    ai_only?: boolean;
  }) =>
    djangoFetch<SubscriptionQuote>(apiUrl("/subscriptions/quote/"), {
      method: "POST",
      headers: djangoHeaders(true),
      body: JSON.stringify(payload),
    }),

  checkout: (payload: {
    plan_code: string;
    billing_cycle: BillingCycle;
    provider: string;
    market_code?: string;
    include_ai_addon?: boolean;
    apply_launch_offer?: boolean;
    launch_terms_acknowledged?: boolean;
    external_reference?: string;
    proof_url?: string;
    payer_note?: string;
    ai_only?: boolean;
  }) =>
    djangoFetch<{
      payment: SubscriptionPaymentRecord;
      quote: SubscriptionQuote;
      gateway: { checkout_url?: string; external_id?: string; pending_approval?: boolean; message?: string };
      entitlements: SubscriptionEntitlements;
    }>(apiUrl("/subscriptions/checkout/"), {
      method: "POST",
      headers: djangoHeaders(true),
      body: JSON.stringify(payload),
    }),

  submitProof: (
    paymentId: string,
    payload: { external_reference?: string; proof_url?: string; payer_note?: string },
  ) =>
    djangoFetch<{ payment: SubscriptionPaymentRecord }>(
      apiUrl(`/subscriptions/payments/${paymentId}/submit-proof/`),
      {
        method: "POST",
        headers: djangoHeaders(true),
        body: JSON.stringify(payload),
      },
    ),

  downgrade: (payload: {
    target_plan_code: string;
    target_billing_cycle?: BillingCycle;
    immediate?: boolean;
  }) =>
    djangoFetch<{
      effective: "immediate" | "period_end";
      target_plan: string;
      target_billing_cycle: BillingCycle;
      staff_warning: string | null;
      entitlements: SubscriptionEntitlements;
    }>(apiUrl("/subscriptions/downgrade/"), {
      method: "POST",
      headers: djangoHeaders(true),
      body: JSON.stringify(payload),
    }),

  toggleCancel: (cancel_at_period_end: boolean) =>
    djangoFetch<{ entitlements: SubscriptionEntitlements }>(apiUrl("/subscriptions/cancel/"), {
      method: "POST",
      headers: djangoHeaders(true),
      body: JSON.stringify({ cancel_at_period_end }),
    }),
};
