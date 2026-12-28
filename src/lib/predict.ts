/**
 * Match predictions from the ratings.
 *
 * Ratings are Massey ratings in goals, so the predicted goal margin of A vs B on a
 * neutral field is rating(A) − rating(B). Win / draw / loss chances: `chances`. `outcomeModel`
 * (what happened between teams with the same gap) is the method used until 2026-12-27, kept for backtests.
 */
export interface Outcome { win: number; draw: number; loss: number; margin: number }
type GameLike = { team1Id: number; team2Id: number; team1Score: number; team2Score: number; date: string };
/** rating-gap band → wins / draws / losses of the side with that gap */
export type OutcomeTable = Map<number, { w: number; d: number; l: number }>;

/**
 * National MLS NEXT events (Fest, MLS NEXT Cup, Generation adidas Cup) pair teams from conferences that rarely
 * meet, so their rating gaps are less certain: 40% is taken off the gap before the chances are read. Tested
 * 2026-12-25: closer to the results at these events, worse for league and Flex games, which keep the full gap.
 * Only events from NATIONAL_FROM on, so earlier events keep the grade of the predictions made for them.
 */
const NATIONAL_KEEP = 0.6;
const NATIONAL_FROM = "2026-12-25";
const NATIONAL = /\bMLS NEXT (Fest|Cup)\b|\bGeneration adidas Cup\b/i;
export function isNationalEvent(name: string, date: string | null | undefined): boolean {
  return !!date && date >= NATIONAL_FROM && NATIONAL.test(name) && !/qualif/i.test(name);
}
/** the model to use for one event's games: `fn`, or `fn` on the reduced gap for a national MLS NEXT event */
export function forEvent(fn: Chances, name: string, date: string | null | undefined): Chances {
  return isNationalEvent(name, date) ? (a, b, wa, wb) => fn(a * NATIONAL_KEEP, b * NATIONAL_KEEP, wa, wb) : fn;
}

/** chances for the side rated `a` against `b`; wa / wb = each side's evidence (evidenceWeights) */
export type Chances = (a: number, b: number, wa?: number, wb?: number) => Outcome;

/**
 * Win / draw / loss chances from the rating gap AND how much recent evidence is behind both ratings: a gap
 * between two thinly tested teams counts for less. Fitted 2026-12-27 on last season's California games with
 * ratings made only from earlier games (scripts/fit-chances.py); on 72,070 games this fall it beat the old table of
 * past results by gap (log loss 0.798 → 0.786), which was learned from the same games that set the ratings and so
 * was 3–4 points too sure of clear favorites. Neutral field: no home edge.
 */
const SLOPE = 1.5, DRAW = Math.exp(-1.085), DOUBT = 4.98;
/** evidence of a team we know nothing about in particular: the middle of the rated teams */
export const TYPICAL_EVIDENCE = 6.5;
export const chances: Chances = (a, b, wa = TYPICAL_EVIDENCE, wb = TYPICAL_EVIDENCE) => {
  const e = (SLOPE * (a - b)) / Math.sqrt(1 + DOUBT ** 2 * (1 / (1 + wa) + 1 / (1 + wb)));
  const win = 1 / (1 + Math.exp(-(e - DRAW))), loss = 1 / (1 + Math.exp(-(-e - DRAW)));
  return { win, draw: 1 - win - loss, loss, margin: a - b };
};

/** each team's evidence: its games, each halved every 105 days, last season's counting a quarter (as in the ratings) */
export function evidenceWeights(games: Array<{ team1Id: number; team2Id: number; date: string }>): Map<number, number> {
  const last = games.reduce((m, g) => (/^\d{4}-\d\d-\d\d/.test(g.date) && g.date > m ? g.date : m), "");
  const season = `${Number(last.slice(5, 7)) >= 8 ? last.slice(0, 4) : Number(last.slice(0, 4)) - 1}-08-01`, end = Date.parse(last.slice(0, 10));
  const out = new Map<number, number>();
  for (const g of games) {
    const w = 0.5 ** ((end - Date.parse(g.date.slice(0, 10))) / 864e5 / 105) * (g.date < season ? 0.25 : 1);
    if (w > 0) for (const id of [g.team1Id, g.team2Id]) out.set(id, (out.get(id) ?? 0) + w);
  }
  return out;
}

const BAND = 0.5, MAX_BAND = 12; // ±6 goals
const band = (diff: number) => Math.max(-MAX_BAND, Math.min(MAX_BAND, Math.round(diff / BAND)));

/** Count outcomes by rating gap. `ratingOf` may depend on the game (ratings frozen before it). */
export function outcomeTable<T extends GameLike>(games: T[], ratingOf: (g: T, teamId: number) => number | undefined): OutcomeTable {
  const table: OutcomeTable = new Map();
  for (const g of games) {
    const a = ratingOf(g, g.team1Id), b = ratingOf(g, g.team2Id);
    if (a === undefined || b === undefined) continue;
    for (const [diff, mine, theirs] of [[a - b, g.team1Score, g.team2Score], [b - a, g.team2Score, g.team1Score]]) {
      const k = band(diff);
      const x = table.get(k) ?? { w: 0, d: 0, l: 0 };
      if (mine > theirs) x.w++; else if (mine === theirs) x.d++; else x.l++;
      table.set(k, x);
    }
  }
  return table;
}

/**
 * Chances for the side rated `a` against `b`. By default the table is learned from `games`
 * since `since` with today's ratings; pass `table` to use one learned elsewhere.
 */
export function outcomeModel(games: GameLike[], rating: Map<number, number>, since: string, table?: OutcomeTable) {
  const t = table ?? outcomeTable(games.filter((g) => g.date && g.date >= since), (_g, id) => rating.get(id));
  return (a: number, b: number): Outcome => {
    const k = band(a - b);
    // thin bands at the extremes: widen to neighbours until there are 200 games
    let w = 0, d = 0, l = 0;
    for (let r = 0; r <= MAX_BAND && w + d + l < 200; r++) {
      for (const kk of r === 0 ? [k] : [k - r, k + r]) {
        const x = t.get(kk);
        if (x) { w += x.w; d += x.d; l += x.l; }
      }
    }
    const n = w + d + l || 1;
    return { win: w / n, draw: d / n, loss: l / n, margin: a - b };
  };
}
