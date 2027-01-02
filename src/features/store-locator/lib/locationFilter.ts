import { haversineKm, type LatLng } from "./geo.ts";

export type LocationFix = LatLng & { accuracy: number };

export type FixFilterState = {
  accepted: LocationFix | null;
  candidate: LocationFix | null;
};

export const INITIAL_FIX_FILTER: FixFilterState = { accepted: null, candidate: null };

/** Above this accuracy (metres), treat a browser fix as coarse (IP/cell estimate). */
export const COARSE_ACCURACY_M = 500;

const JITTER_KM = 0.02;
const SHARPER_RATIO = 0.7;
const CONFIDENT_ACCURACY_M = 100;
const CANDIDATE_RADIUS_KM = 0.15;
const CANDIDATE_ACCURACY_RATIO = 2;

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

  // Ignore an obvious coarse network bounce while we hold a confident fix.
  const coarseBounce =
    prevAccuracy <= CONFIDENT_ACCURACY_M &&
    nextAccuracy > COARSE_ACCURACY_M &&
    nextAccuracy > prevAccuracy * 4;
  if (coarseBounce) {
    return { state: { accepted: prev, candidate: null }, changed: false };
  }

  // A sharper fix that clears up an uncertain/coarse position replaces it
  // immediately, no matter how far away the corrected point is.
  const muchSharper = nextAccuracy < prevAccuracy * SHARPER_RATIO;
  const uncertaintyKm = (prevAccuracy + nextAccuracy) / 1000;
  if (muchSharper && (prevAccuracy > CONFIDENT_ACCURACY_M || distanceKm <= uncertaintyKm * 2)) {
    return { state: { accepted: next, candidate: null }, changed: true };
  }

  // Genuine movement can report somewhat lower accuracy (indoors, between
  // satellites), so accept it once two consecutive fixes agree.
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
