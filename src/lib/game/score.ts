// Points carry 4 decimals at most (2-decimal gross x whole percent / 100).
// Everything is rounded to 4 decimals so float noise never makes or breaks a tie.
export const units4 = (x: number) => Math.round(x * 1e4);
export const round4 = (x: number) => units4(x) / 1e4;

/** Null when nothing was spent on a film that has a score. */
export const pointsPerDollar = (points: number, scoredSpent: number) =>
  scoredSpent > 0 ? points / scoredSpent : null;

export function filmScore(grossM: number, tomatometer: number | null): number | null {
  if (tomatometer === null) return null;
  return round4((Math.round(grossM * 100) * tomatometer) / 1e4);
}
