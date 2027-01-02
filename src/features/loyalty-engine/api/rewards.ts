import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import type { Reward, Redemption, LoyaltyRules } from "../../../shared/types/api.types";
import { loyaltyEngineApiRoutes } from "./routes";

/** What the merchant sees after confirming a customer's points redemption. */
export interface RewardConfirmation {
  success: boolean;
  customer_name: string;
  reward_name: string;
  points_spent: number;
  code: string;
}

export const loyaltyApi = {
  getRules: async (): Promise<LoyaltyRules> => {
    return djangoFetch<LoyaltyRules>(apiUrl(loyaltyEngineApiRoutes.rules), {
      headers: authHeaders(),
    });
  },

  saveRules: async (
    input: Pick<
      LoyaltyRules,
      | "points_per_npr"
      | "streak_multiplier"
      | "welcome_bonus"
      | "birthday_bonus"
      | "streak_min_amount"
    >,
  ): Promise<LoyaltyRules> => {
    return djangoFetch<LoyaltyRules>(apiUrl(loyaltyEngineApiRoutes.rules), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  getRewards: async (): Promise<Reward[]> => {
    return djangoFetch<Reward[]>(apiUrl(loyaltyEngineApiRoutes.merchantRewards), {
      headers: authHeaders(),
    });
  },

  createReward: async (
    input: Omit<Reward, "id" | "merchant_id" | "created_at" | "linked_menu_item_name">,
  ): Promise<Reward> => {
    return djangoFetch<Reward>(apiUrl(loyaltyEngineApiRoutes.createReward), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  updateReward: async (id: string, input: Partial<Reward>): Promise<Reward> => {
    return djangoFetch<Reward>(apiUrl(loyaltyEngineApiRoutes.reward(id)), {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(input),
    });
  },

  deleteReward: async (id: string): Promise<void> => {
    return djangoFetch<void>(apiUrl(loyaltyEngineApiRoutes.reward(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },

  confirmRedemption: async (code: string): Promise<RewardConfirmation> => {
    const data = await djangoFetch<Partial<RewardConfirmation> & { reward_name?: string }>(
      apiUrl(loyaltyEngineApiRoutes.confirmRedemption),
      {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({ code }),
      },
    );
    // The server returns every field a confirmation receipt needs. Passing them
    // all through used to throw away the reward name and the code itself,
    // which left the merchant reading "Customer spent 50 points" and having to
    // work out what they had just handed over.
    return {
      success: true,
      customer_name: data.customer_name ?? "Customer",
      reward_name: data.reward_name ?? "",
      points_spent: data.points_spent ?? 0,
      code: data.code ?? code.trim().toUpperCase(),
    };
  },

  getRedemptions: async (): Promise<Redemption[]> => {
    return djangoFetch<Redemption[]>(apiUrl(loyaltyEngineApiRoutes.redemptions), {
      headers: authHeaders(),
    });
  },
};
