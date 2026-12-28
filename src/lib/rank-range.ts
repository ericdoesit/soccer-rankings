/**
 * "Likely 40–75": the places a team could hold if its rating is off by a normal amount. Ratings are estimates, and
 * the fewer recent games behind one, the further it can be off. The range never changes a rating or the order.
 *
 * RATING_DOUBT is measured, not chosen (scripts/fit-rank-ranges.py, 2026-12-27): all games split in half at random
 * and every California team rated from each half; the two ratings differ as if each is off by 2.21 / √(1 + evidence)
 * goals. An 80% range built that way held 82% of the time on splits it was not fitted to.
 */
const RATING_DOUBT = 2.21, EIGHTY_PERCENT = 1.2816;

/** how many goals a rating could be off either way (80% sure); evidence from predict.ts evidenceWeights */
export const ratingMargin = (evidence: number) => Math.round((EIGHTY_PERCENT * RATING_DOUBT * 100) / Math.sqrt(1 + evidence)) / 100;

/**
 * Best and worst likely place of each team in one ranked list (one age group and gender, highest score first):
 * where it would stand with its rating higher or lower by its margin, everyone else unchanged.
 */
export function rankRanges(list: Array<{ score: number; margin?: number }>): Array<[number, number] | null> {
  // teams with a higher score than x, not counting the team itself
  const above = (x: number) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].score > x) lo = m + 1; else hi = m; } return lo; };
  return list.map((t, i) => (t.margin === undefined ? null : [Math.min(above(t.score + t.margin), i) + 1, Math.max(above(t.score - t.margin), i + 1)]));
}
