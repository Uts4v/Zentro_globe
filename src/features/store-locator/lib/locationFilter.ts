import { haversineKm, type LatLng } from "./geo.ts";

export type LocationFix = LatLng & { accuracy: number };

export type FixFilterState = {
  accepted: LocationFix | null;
  candidate: LocationFix | null;
};

export const INITIAL_FIX_FILTER: FixFilterState = { accepted: null, candidate: null };

const JITTER_KM = 0.02;
const SHARPER_RATIO = 0.7;
const COARSE_FIX_M = 150;
const WORSE_RATIO = 1.25;
const WORSE_MARGIN_M = 25;
const CANDIDATE_RADIUS_KM = 0.15;
const CANDIDATE_ACCURACY_RATIO = 1.5;

export function nextLocationFix(
  state: FixFilterState,
  next: LocationFix,
  force = false,
): { state: FixFilterState; changed: boolean } {
  const prev = state.accepted;
  if (!prev || force) {
    return { state: { accepted: next, candidate: null }, changed: true };
  }

  const prevAccuracy = Math.max(prev.accuracy, 1);
  const nextAccuracy = Math.max(next.accuracy, 1);
  const distanceKm = haversineKm(prev, next);

  if (distanceKm < JITTER_KM) {
    if (nextAccuracy < prevAccuracy * SHARPER_RATIO) {
      return { state: { accepted: next, candidate: null }, changed: true };
    }
    return { state: { accepted: prev, candidate: null }, changed: false };
  }

  const clearlyWorse =
    nextAccuracy > prevAccuracy * WORSE_RATIO && nextAccuracy > prevAccuracy + WORSE_MARGIN_M;
  if (clearlyWorse) {
    return { state: { accepted: prev, candidate: null }, changed: false };
  }

  const muchSharper = nextAccuracy < prevAccuracy * SHARPER_RATIO;
  const uncertaintyKm = (prevAccuracy + nextAccuracy) / 1000;
  if (muchSharper && (prevAccuracy > COARSE_FIX_M || distanceKm <= uncertaintyKm * 2)) {
    return { state: { accepted: next, candidate: null }, changed: true };
  }

  const candidate = state.candidate;
  if (candidate) {
    const candidateAccuracy = Math.max(candidate.accuracy, 1);
    const candidateDistanceKm = haversineKm(candidate, next);
    const toleranceKm = Math.max(CANDIDATE_RADIUS_KM, (candidateAccuracy + nextAccuracy) / 1000);
    const stable =
      candidateDistanceKm <= toleranceKm &&
      nextAccuracy <= candidateAccuracy * CANDIDATE_ACCURACY_RATIO;
    if (stable) {
      return { state: { accepted: next, candidate: null }, changed: true };
    }
  }

  return { state: { accepted: prev, candidate: next }, changed: false };
}
