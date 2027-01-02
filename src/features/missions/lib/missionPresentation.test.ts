import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatMissionGoal,
  formatMissionProgress,
  formatMissionTarget,
  getMissionTargetFieldLabel,
  getMissionTypeLabel,
} from "./missionPresentation.ts";

test("labels mission types for customers and merchants", () => {
  assert.equal(getMissionTypeLabel("order_count"), "Order count");
  assert.equal(getMissionTypeLabel("spend_amount"), "Spend amount");
  assert.equal(getMissionTypeLabel("visit_streak"), "Visit streak");
  assert.equal(getMissionTypeLabel("custom_goal"), "Custom Goal");
  assert.equal(getMissionTypeLabel(null), "Mission");
});

test("formats order count goals and progress", () => {
  const mission = {
    mission_type: "order_count",
    target_count: 5,
    current_count: 2,
  };
  assert.equal(formatMissionGoal(mission), "Place 5 orders");
  assert.equal(formatMissionProgress(mission), "2 / 5 orders");
  assert.equal(formatMissionTarget(mission), "5 orders");
  assert.equal(
    formatMissionGoal({ mission_type: "order_count", target_count: 1 }),
    "Place 1 order",
  );
});

test("formats spend missions using the merchant currency", () => {
  const mission = {
    mission_type: "spend_amount",
    target_count: 10000,
    current_count: 1200,
    currency_symbol: "Rs",
  };
  assert.equal(formatMissionGoal(mission), "Spend Rs 10,000");
  assert.equal(formatMissionProgress(mission), "Rs 1,200 / Rs 10,000");
  assert.equal(formatMissionTarget(mission), "Rs 10,000");
  assert.equal(formatMissionProgress({ ...mission, currency_symbol: "₹" }), "₹ 1,200 / ₹ 10,000");
});

test("formats visit streak missions in days", () => {
  const mission = {
    mission_type: "visit_streak",
    target_count: 3,
    current_count: 2,
  };
  assert.equal(formatMissionGoal(mission), "Visit 3 days in a row");
  assert.equal(formatMissionProgress(mission), "2 / 3 days");
  assert.equal(formatMissionTarget(mission), "3 days");
  assert.equal(
    formatMissionGoal({ mission_type: "visit_streak", target_count: 1 }),
    "Visit 1 day in a row",
  );
});

test("handles legacy and unknown mission types", () => {
  assert.equal(formatMissionGoal({ mission_type: "referral", target_count: 2 }), "Refer 2 friends");
  assert.equal(
    formatMissionProgress({ mission_type: "visit", target_count: 4, current_count: 1 }),
    "1 / 4 visits",
  );
  assert.equal(
    formatMissionProgress({ mission_type: "mystery", target_count: 3, current_count: 1 }),
    "1 / 3",
  );
});

test("labels the target field for the selected mission type", () => {
  assert.equal(getMissionTargetFieldLabel("order_count"), "Target orders");
  assert.equal(getMissionTargetFieldLabel("spend_amount", "₹"), "Target amount (₹)");
  assert.equal(getMissionTargetFieldLabel("visit_streak"), "Target days");
});
