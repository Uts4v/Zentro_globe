import assert from "node:assert/strict";
import { test } from "node:test";
import type { MerchantDiscoveryItem } from "@/shared/types/api.types";
import { discoveryParams, visibleStores } from "./discover.ts";

const area = { lat: 27.7, lng: 85.3, radiusKm: 10 };
const list = { view: "list" } as const;
const stores: MerchantDiscoveryItem[] = ["27.72", "27.701", null].map((latitude, i) => ({
  id: i + 1,
  slug: "store-" + i,
  business_name: "Store " + i,
  address: null,
  phone: null,
  logo_url: null,
  business_type: null,
  is_open: true,
  latitude,
  longitude: "85.3",
  distance_km: 5,
  is_featured: i === 0,
}));

test("idle and sort-only searches need a location, but quick filters work without one", () => {
  assert.equal(discoveryParams(list, null), null);
  assert.equal(discoveryParams({ ...list, sort: "name", radius: 5 }, null), null);
  assert.equal(discoveryParams({ ...list, open: true }, null)?.open, true);
  assert.equal(discoveryParams({ ...list, offers: true }, null)?.has_offers, true);
  assert.equal(discoveryParams({ ...list, branches: true }, null)?.has_brand, true);
  assert.equal(discoveryParams({ ...list, category: "cafe" }, null)?.category, "cafe");
});

test("a map search keeps the selected filters and passes its own radius", () => {
  const params = discoveryParams(
    { view: "map", q: "Thamel", radius: 25, brand: "brew", sort: "name", open: true },
    area,
  );
  assert.ok(params);
  assert.equal(params.lat, area.lat);
  assert.equal(params.lng, area.lng);
  assert.equal(params.radius_km, area.radiusKm);
  assert.equal(params.q, "Thamel");
  assert.equal(params.brand, "brew");
  assert.equal(params.sort, "name");
  assert.equal(params.open, true);
});

test("nearest uses the customer's position, with unpinned results last and cached data unchanged", () => {
  const results = visibleStores(stores, {}, area, true);
  assert.deepEqual(
    results.map((store) => store.id),
    [2, 1, 3],
  );
  assert.ok(results[0].distance_km! < 0.12);
  assert.equal(results[2].distance_km, null);
  assert.deepEqual(
    stores.map((store) => store.distance_km),
    [5, 5, 5],
  );
});

test("non-distance sorts preserve server ranking while updating distances", () => {
  const results = visibleStores(stores, { sort: "name" }, area, false);
  assert.deepEqual(
    results.map((store) => store.id),
    [1, 2, 3],
  );
  assert.ok(results[0].distance_km! > results[1].distance_km!);
});

test("a viewport without GPS never implies a distance from the customer", () => {
  const results = visibleStores(stores, { merchant: "2" }, null, true);
  assert.deepEqual(
    results.map((store) => store.id),
    [2],
  );
  assert.equal(results[0].distance_km, null);
});
