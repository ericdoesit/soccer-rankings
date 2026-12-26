import { getDataSet, leagueFamily, type DataSet } from "@/lib/data";
import { readPrecomputed } from "@/lib/precomputed";
import { eventState, inScopeEvent, inScopeState, playedInScope, SCOPE } from "@/lib/scope";

/**
 * Finished tournaments for the Events tab: every event in our games whose games span at
 * most a week (so season-long leagues stay out) and that has finished, newest first.
 * Results are on /tournament/<name>.
 */
export interface PastEvent {
  name: string; start: string; end: string; games: number; teams: number;
  /** most common state among its teams ("CAS", "AZ"…), for a hint of where it was; its own state when it was played outside California */
  state: string | null;
}

/** Tournaments and State Cups can span several weekends; season leagues (> 45 days or a known leagueFamily) stay out. */
const MAX_SPAN_DAYS = 45;
const MIN_GAMES = 6;
const NOT_TOURNAMENT = /\b(ysl|3v3|5v5)\b/i;
const cache = new WeakMap<DataSet, PastEvent[]>();

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;

let finished: { from: PastEvent[]; day: string; list: PastEvent[] } | null = null;
/** finished before today; the list itself is prepared ahead (data/precomputed/past-events.json) */
export function getPastEvents(): PastEvent[] {
  const from = readPrecomputed<PastEvent[]>("past-events") ?? computePastEvents(), day = new Date().toISOString().slice(0, 10);
  if (!finished || finished.from !== from || finished.day !== day) finished = { from, day, list: from.filter((e) => e.end < day) };
  return finished.list;
}

export function computePastEvents(): PastEvent[] {
  const data = getDataSet();
  const hit = cache.get(data);
  if (hit) return hit;
  const teamState = new Map(data.teams.map((t) => [t.id, t.state]));
  const listedHere = new Set(data.teams.filter((t) => t.rankable && inScopeState(t.state)).map((t) => t.id));
  const by = new Map<string, { start: string; end: string; games: number; teams: Set<number> }>();
  for (const g of data.games) {
    if (!g.tournamentName || !/^\d{4}-\d{2}-\d{2}/.test(g.date ?? "")) continue;
    const e = by.get(g.tournamentName) ?? { start: g.date, end: g.date, games: 0, teams: new Set<number>() };
    if (g.date < e.start) e.start = g.date;
    if (g.date > e.end) e.end = g.date;
    e.games++;
    e.teams.add(g.team1Id); e.teams.add(g.team2Id);
    by.set(g.tournamentName, e);
  }
  const out: PastEvent[] = [];
  for (const [name, e] of by) {
    if (e.games < MIN_GAMES || days(e.start, e.end) > MAX_SPAN_DAYS) continue;
    // events played inside the site's scope; from elsewhere, the ones enough of our teams played in, or picked by hand (src/lib/scope.ts)
    const elsewhere = !playedInScope(name), picked = SCOPE.alsoShownEvents.some((x) => x === name) || (elsewhere && inScopeEvent(name));
    if (elsewhere && !picked && [...e.teams].filter((id) => listedHere.has(id)).length < SCOPE.minTeamsElsewhere) continue;
    // a hand-picked event stays even when its name reads like a league ("MLS NEXT Fest", "ECNL Phoenix")
    if (!picked && (leagueFamily(name) || NOT_TOURNAMENT.test(name))) continue;
    const votes = new Map<string, number>();
    for (const id of e.teams) { const s = teamState.get(id); if (s && s !== "—") votes.set(s, (votes.get(s) ?? 0) + 1); }
    const state = elsewhere ? eventState(name) : [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    out.push({ name, start: e.start, end: e.end, games: e.games, teams: e.teams.size, state });
  }
  out.sort((a, b) => b.end.localeCompare(a.end) || b.games - a.games);
  cache.set(data, out);
  return out;
}
