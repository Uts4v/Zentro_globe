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

test("accepts a trusted fix that replaces a coarse wrong-area fix regardless of distance", () => {
  const coarse = fix(A.lat + 0.2, A.lng + 0.2, 2500);
  const correct = fix(A.lat, A.lng, 20);
  const { state, results } = apply([{ fix: coarse }, { fix: correct }]);
  assert.equal(results[1].changed, true);
  assert.deepEqual(state.accepted, correct);
});

test("accepts a real move that reports somewhat worse accuracy after confirmation", () => {
  const start = fix(A.lat, A.lng, 10);
  const moved = fix(A.lat + 0.002, A.lng, 60);
  const movedAgain = fix(A.lat + 0.0025, A.lng, 55);
  const { state, results } = apply([{ fix: start }, { fix: moved }, { fix: movedAgain }]);
  assert.equal(results[1].changed, false);
  assert.equal(results[2].changed, true);
  assert.deepEqual(state.accepted, movedAgain);
});

test("rejects a far coarse bounce while holding a confident fix", () => {
  const start = fix(A.lat, A.lng, 15);
  const bounced = fix(A.lat + 0.1, A.lng + 0.1, 900);
  const { state, results } = apply([{ fix: start }, { fix: bounced }]);
  assert.equal(results[1].changed, false);
  assert.deepEqual(state.accepted, start);
  assert.equal(state.candidate, null);
});

test("recovers from an overconfident wrong first fix once correct fixes agree", () => {
  const wrong = fix(A.lat, A.lng, 20);
  const correct = fix(A.lat + 0.02, A.lng, 30);
  const correctAgain = fix(A.lat + 0.0202, A.lng, 28);
  const { state, results } = apply([{ fix: wrong }, { fix: correct }, { fix: correctAgain }]);
  assert.equal(results[0].changed, true);
  assert.equal(results[1].changed, false);
  assert.equal(results[2].changed, true);
  assert.deepEqual(state.accepted, correctAgain);
});
