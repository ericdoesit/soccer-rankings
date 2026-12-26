/**
 * What the Predictions page and the home page show of the games ahead: the biggest matchups at each event with a
 * schedule and in the MLS NEXT leagues. Computed by scripts/build-precomputed.ts so those pages don't load the snapshot.
 */
import { getDataSet } from "./data";
import { getListedRank, stateRankLabel } from "./explore";
import { getUpcomingEvents } from "./events";
import { getMlsPredictions } from "./mlsnext";
import { readPrecomputed } from "./precomputed";
import { scheduledChances, scheduledGamesForEvent, scheduledResult } from "./scheduled-games";

export interface Matchup {
  id: number; date: string; group: string; label: string;
  home: { id: number; name: string; rank: string }; away: { id: number; name: string; rank: string };
  win: number; draw: number; loss: number;
}
export interface EventAhead { id: number; games: number; matchups: Matchup[] }
export interface Highlights { events: EventAhead[]; mls: Matchup[] }

type Candidate = Omit<Matchup, "home" | "away"> & { a: number; b: number };
/** the two best-ranked teams meeting: lowest ranks added together, one game per age group, no team twice */
function biggest(list: Candidate[], limit: number, names: Map<number, string>): Matchup[] {
  const scored = list.flatMap((g) => {
    const x = getListedRank(g.a), y = getListedRank(g.b);
    return x !== null && y !== null ? [{ g, s: x + y }] : [];
  }).sort((p, q) => p.s - q.s || p.g.date.localeCompare(q.g.date));
  const groups = new Set<string>(), teams = new Set<number>(), out: Matchup[] = [];
  for (const { g: { a, b, ...g } } of scored) {
    if (out.length >= limit) break;
    if (groups.has(g.group) || teams.has(a) || teams.has(b)) continue;
    groups.add(g.group); teams.add(a); teams.add(b);
    const side = (id: number) => ({ id, name: names.get(id) ?? `#${id}`, rank: stateRankLabel(id) ?? "" });
    out.push({ ...g, home: side(a), away: side(b) });
  }
  return out.sort((p, q) => p.date.localeCompare(q.date));
}

export function computeHighlights(today = new Date().toISOString().slice(0, 10)): Highlights {
  const old = (label: string) => Number(/U(\d+)/.exec(label)?.[1] ?? 0) >= 11; // no spotlight on the youngest players
  const names = new Map(getDataSet().teams.map((t) => [t.id, t.name]));
  const events = getUpcomingEvents().events.flatMap((e): EventAhead[] => {
    const ahead = (e.scheduled ?? 0) > 0 ? scheduledGamesForEvent(e.name).filter((g) => g.date >= today && !scheduledResult(g)) : [];
    if (!ahead.length) return [];
    const list = ahead.filter((g) => old(g.division)).flatMap((g): Candidate[] => {
      const c = scheduledChances(g);
      return c && g.homeTeamId !== null && g.awayTeamId !== null
        ? [{ id: g.id, date: g.date, group: g.division.split(" ").slice(0, 2).join(" "), label: g.division, a: g.homeTeamId, b: g.awayTeamId, win: c.win, draw: c.draw, loss: c.loss }] : [];
    });
    return [{ id: e.id, games: ahead.length, matchups: biggest(list, 6, names) }];
  });
  const mls = (getMlsPredictions()?.conferences ?? []).flatMap((c) => c.upcoming.filter((m) => m.date >= today && !m.noData && m.homeTeamId && m.awayTeamId)
    .map((m): Candidate => ({ id: m.matchId, date: m.date, group: `${c.division}|${c.ageGroup}`, label: `MLS NEXT ${c.division === "academy" ? "Academy" : "Homegrown"} · ${c.ageGroup}`,
      a: m.homeTeamId!, b: m.awayTeamId!, win: m.win, draw: m.draw, loss: m.loss })));
  return { events, mls: biggest(mls, 8, names) };
}

/** highlights still ahead of today */
export function getHighlights(): Highlights {
  const h = readPrecomputed<Highlights>("highlights") ?? computeHighlights();
  const today = new Date().toISOString().slice(0, 10);
  const ahead = (l: Matchup[]) => l.filter((m) => m.date >= today);
  return { events: h.events.map((e) => ({ ...e, matchups: ahead(e.matchups) })), mls: ahead(h.mls) };
}
