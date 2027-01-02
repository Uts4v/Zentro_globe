/**
 * Loyalty redemption from a POS terminal.
 *
 * An employee working a till is not signed in to the merchant dashboard, so
 * these are the routes they can actually reach. They mirror the dashboard
 * confirmations and go through the same server-side rules; the only thing that
 * differs is that the acting employee is named explicitly so the POS audit log
 * records who handed the reward over.
 *
 * Nothing here is queued for offline replay. A redemption gives something away
 * for free, so it needs the server's answer before it happens: an offline till
 * can still take orders, but cannot confirm a reward.
 */

import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { posAuthHeaders } from "../offline/pos-auth";
import { posApiRoutes } from "./routes";
import type { MerchantPunchCard, PunchCardEvent } from "@/shared/types/api.types";

function headers(): Record<string, string> {
  return {
    ...posAuthHeaders(),
    "Content-Type": "application/json",
  };
}

export interface PosCustomerPunchCardItem {
  id: number;
  punch_card_id: number;
  punch_card_name: string;
  mode: "per_order" | "per_streak";
  reward_text: string;
  stamp_icon: string;
  color_scheme: string;
  current_stamps: number;
  stamps_required: number;
  is_completed: boolean;
  is_redeemed: boolean;
  completed_at: string | null;
  proof_code: string;
  proof_code_expires_at: string | null;
  proof_code_used: boolean;
  started_at: string;
  updated_at: string;
}

export interface PosCustomerLoyaltyProfile {
  customer: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    membership_number: string;
    transfer_code: string;
    joined_at: string | null;
  };
  wallet: {
    points_balance: number;
    lifetime_points: number;
    redeemed_points: number;
    tier_level: string;
    order_count: number;
    streak_days: number;
  };
  templates: MerchantPunchCard[];
  active_cards: PosCustomerPunchCardItem[];
  completed_cards: PosCustomerPunchCardItem[];
  recent_events: PunchCardEvent[];
  recent_transactions: PosPointTransaction[];
}

export interface GiveLoyaltyPunchPayload {
  customer_id: number;
  punch_card_id: number | string;
  count?: number;
  note?: string;
  worker_id?: string;
}

export interface GiveLoyaltyPunchResult {
  success: boolean;
  customer_id: number;
  customer_name: string;
  punch_card_id: number;
  punch_card_name: string;
  customer_card_id: number;
  punches_added: number;
  current_stamps: number;
  stamps_required: number;
  is_completed: boolean;
  reward_text: string;
  awarded_by: string;
}

export interface PunchCardRedemptionResult {
  success: boolean;
  customer_name: string;
  reward_text: string;
  order_id: number;
  new_card_started: boolean;
}

export interface RewardRedemptionResult {
  success: boolean;
  customer_name: string;
  reward_name: string;
  points_spent: number;
  code: string;
}

export interface PosPointTransaction {
  id: string;
  customer_id: string;
  customer_name: string;
  transaction_type: string;
  points: number;
  balance_before: number;
  balance_after: number;
  description?: string;
  created_at: string;
}

/** Look up a customer's loyalty cards, points, templates, and history at this store. */
export const posGetCustomerLoyaltyCards = (customerId: number, workerId?: string) =>
  djangoFetch<PosCustomerLoyaltyProfile>(
    apiUrl(posApiRoutes.customerLoyaltyCards(customerId, workerId)),
    {
      headers: headers(),
    },
  );

/** Award one or more manual loyalty punches to a customer's stamp card. */
export const posGiveLoyaltyPunch = (payload: GiveLoyaltyPunchPayload) =>
  djangoFetch<GiveLoyaltyPunchResult>(apiUrl(posApiRoutes.giveLoyaltyPunch), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(payload),
  });

/** Confirm a customer's completed punch card from their proof code. */
export const posConfirmPunchCard = (proofCode: string, workerId: string) =>
  djangoFetch<PunchCardRedemptionResult>(apiUrl(posApiRoutes.confirmPunchCard), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ proof_code: proofCode.trim().toUpperCase(), worker_id: workerId }),
  });

/** Confirm a points redemption the customer already paid for in the app. */
export const posConfirmReward = (code: string, workerId: string) =>
  djangoFetch<RewardRedemptionResult>(apiUrl(posApiRoutes.confirmReward), {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ code: code.trim().toUpperCase(), worker_id: workerId }),
  });

/** Recent point activity, so staff can answer "what did they just spend?". */
export const posLoyaltyTransactions = (limit = 25) =>
  djangoFetch<PosPointTransaction[]>(apiUrl(posApiRoutes.loyaltyTransactions(limit)), {
    headers: headers(),
  });
