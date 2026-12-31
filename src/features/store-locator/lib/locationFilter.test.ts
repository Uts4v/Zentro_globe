import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_FIX_FILTER,
  nextLocationFix,
  type FixFilterState,
  type LocationFix,
} from "./locationFilter.ts";

const A = { lat: 27.7172, lng: 85.324 };
const fix = (lat: number, lng: number, accuracy: number): LocationFix => ({
  lat,
  lng,
  accuracy,
});

function apply(sequence: Array<{ fix: LocationFix; force?: boolean }>) {
  let state: FixFilterState = INITIAL_FIX_FILTER;
  const results: Array<{ state: FixFilterState; changed: boolean }> = [];
  for (const step of sequence) {
    const result = nextLocationFix(state, step.fix, step.force);
    state = result.state;
    results.push(result);
  }
  return { state, results };
}

test("accepts the first fix", () => {
  const { state, results } = apply([{ fix: fix(A.lat, A.lng, 25) }]);
  assert.equal(results[0].changed, true);
  assert.deepEqual(state.accepted, fix(A.lat, A.lng, 25));
});

test("ignores tiny movement unless accuracy improves", () => {
  const first = fix(A.lat, A.lng, 30);
  const jitter = fix(A.lat + 0.00005, A.lng, 30);
  const sharper = fix(A.lat + 0.00005, A.lng, 10);
  const { results } = apply([{ fix: first }, { fix: jitter }, { fix: sharper }]);
  assert.equal(results[1].changed, false);
  assert.equal(results[2].changed, true);
  assert.deepEqual(results[2].state.accepted, sharper);
});

test("rejects a distant jump when the new fix is less accurate", () => {
  const correct = fix(A.lat, A.lng, 20);
  const drifted = fix(A.lat + 0.05, A.lng + 0.05, 500);
  const { state, results } = apply([{ fix: correct }, { fix: drifted }]);
  assert.equal(results[1].changed, false);
  assert.deepEqual(state.accepted, correct);
});

test("accepts a much sharper fix that corrects a coarse location", () => {
  const coarse = fix(A.lat, A.lng, 2500);
  const sharp = fix(A.lat + 0.1, A.lng + 0.1, 20);
  const { state, results } = apply([{ fix: coarse }, { fix: sharp }]);
  assert.equal(results[1].changed, true);
  assert.deepEqual(state.accepted, sharp);
});

test("requires two consistent fixes before accepting a distant relocation", () => {
  const start = fix(A.lat, A.lng, 20);
  const moved = fix(A.lat + 0.01, A.lng, 20);
  const movedAgain = fix(A.lat + 0.0102, A.lng, 20);
  const { state, results } = apply([{ fix: start }, { fix: moved }, { fix: movedAgain }]);
  assert.equal(results[1].changed, false);
  assert.equal(results[2].changed, true);
  assert.deepEqual(state.accepted, movedAgain);
});

test("rejects two distant fixes that disagree with each other", () => {
  const start = fix(A.lat, A.lng, 20);
  const moved = fix(A.lat + 0.01, A.lng, 20);
  const elsewhere = fix(A.lat - 0.05, A.lng, 20);
  const { state, results } = apply([{ fix: start }, { fix: moved }, { fix: elsewhere }]);
  assert.equal(results[1].changed, false);
  assert.equal(results[2].changed, false);
  assert.deepEqual(state.accepted, start);
  assert.deepEqual(state.candidate, elsewhere);
});

test("a forced refresh accepts the next fix", () => {
  const start = fix(A.lat, A.lng, 20);
  const jumped = fix(A.lat + 0.05, A.lng, 500);
  const { state, results } = apply([{ fix: start }, { fix: jumped, force: true }]);
  assert.equal(results[1].changed, true);
  assert.deepEqual(state.accepted, jumped);
});
