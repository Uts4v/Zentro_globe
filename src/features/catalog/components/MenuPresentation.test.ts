import assert from "node:assert/strict";
import { test } from "node:test";
import type { MenuItem } from "@/shared/types/api.types";
import { catalogMerchant } from "../api/publicCatalog.ts";
import { menuResults, catalogPrice } from "./MenuPresentation.ts";

const profile = { id: 1, slug: "river", logo_url: null, is_open: true };

test("public menus get the café name, current opening state and currency from the API", () => {
  const result = catalogMerchant({
    merchant: { ...profile, business_name: "River Café", is_open_now: false },
    currency: { code: "USD", symbol: "$" },
  });
  assert.equal(result.name, "River Café");
  assert.equal(result.currency_code, "USD");
  assert.equal(result.currency_symbol, "$");
  assert.equal(result.is_open, false);
});

test("catalogs with existing merchant fields keep them", () => {
  const existing = { ...profile, name: "River", currency_code: "INR", currency_symbol: "₹" };
  assert.deepEqual(catalogMerchant({ merchant: existing }), existing);
});

const item: MenuItem = {
  id: "1",
  merchant_id: "1",
  name: "Chai",
  price: "120.00",
  description: "Fresh ginger",
  category: "Tea",
  image_url: "",
  is_available: true,
  is_featured: false,
  loyalty_reward: false,
  points_per_item: 0,
  emoji: "",
  created_at: "",
  updated_at: "",
};
const pastry = {
  ...item,
  id: "2",
  name: "Cinnamon roll",
  category: "Bakery",
  description: "Glazed",
  dietary_tags: ["vegan"],
  price: "150",
  discount_price: "95.50",
};
const variant = { ...item, id: "3", name: "Black tea", price: "80", from_price: "160.00" };
const items = [item, pastry, variant];

test("menu search combines a category with case-insensitive names, descriptions and dietary tags", () => {
  assert.deepEqual(menuResults(items, "Tea", " GINGER ", "default"), [item, variant]);
  assert.deepEqual(menuResults(items, null, "VEGAN", "default"), [pastry]);
  assert.deepEqual(menuResults(items, "Tea", "roll", "default"), []);
  assert.deepEqual(menuResults(items, null, "bakery", "default"), [pastry]);
});

test("price sorting uses the available variant minimum and discounts without reordering the cached catalog", () => {
  assert.equal(catalogPrice({ ...item, from_price: "0" }), 0);
  assert.deepEqual(menuResults(items, null, "", "low"), [pastry, item, variant]);
  assert.deepEqual(menuResults(items, null, "", "high"), [variant, item, pastry]);
  assert.deepEqual(menuResults(items, null, "", "name"), [variant, item, pastry]);
  assert.deepEqual(items, [item, pastry, variant]);
});
