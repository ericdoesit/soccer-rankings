import fs from "fs";
import path from "path";
import { getDataSet, getVisitingIds, isListedTeam, type DataSet } from "@/lib/data";
import { inScopeState } from "@/lib/scope";
import { LEAGUES } from "@/lib/directory/leagues";

/**
 * Rankings inside one league (SoCal Soccer League, NorCal Premier, …): every rated team that
 * plays this season's league event(s), ranked by rating within its age group + gender, with
 * its division and league record. Unlike the main rankings, a team doesn't need tracked
 * competitions to appear here: these are for clubs comparing themselves within their league.
 */
export interface LeagueRankRow {
  rank: number; teamId: number; name: string; club: string; ageGroup: string; gender: string;
  rating: number; division: string | null; w: number; d: number; l: number;
  /** flight level for filtering: SoCal "F1"–"F4", NorCal "Premier" / "Gold" / "Silver" / "Bronze", SoCal N1 "Premier 1" / "Premier 2" */
  level: string | null;
  /** listed in the main West rankings */
  westListed: boolean;
  /** place in the West rankings of its age group + gender, when listed there */
  westRank: number | null;
}
export interface LeagueRankings {
  season: string; events: string[];
  groups: Map<string, LeagueRankRow[]>; // "U13|Boys" → rows
  unrated: number;
  /** leagues with tiers inside an age group (SoCal N1) */
  tiers?: LeagueTiers;
}

/** One league group ("U15 boys, Premier 2 Gold"): typical rating and number of rated teams */
export interface TierCell { median: number; teams: number }
export interface LeagueTiers {
  /** by the league's own age groups; `second` holds the equal groups of the second tier, best typical rating first */
  rows: Array<{ age: string; gender: "Boys" | "Girls"; top: TierCell; second: Array<TierCell & { name: string }> }>;
  /** second-tier groups, and how many have a lower typical rating than the top tier of their age group */
  secondGroups: number; secondBelow: number;
  /** second-tier teams, and how many are rated at or above the typical top-tier team of their age group */
  secondTeams: number; secondAbove: number;
  /** middle of the age groups' gaps between the two tiers' typical ratings, in goals */
  gap: number;
}

/** Leagues whose division names carry a tier: "B2011/12 Premier 2 Gold" (Gold, Navy and White are equal groups) */
const TIERED = new Set(["n1-west-3-socal"]);
const tierOf = (division: string | null) => {
  const m = division?.match(/\bPremier ([12])\b\s*(.*)$/);
  return m ? { tier: Number(m[1]) as 1 | 2, group: m[2].trim() } : null;
};
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function computeTiers(teams: Array<{ age: string; gender: "Boys" | "Girls"; rating: number; division: string | null }>): LeagueTiers | undefined {
  const by = new Map<string, { age: string; gender: "Boys" | "Girls"; top: number[]; second: Map<string, number[]> }>();
  for (const t of teams) {
    const tier = tierOf(t.division);
    if (!tier) continue;
    const k = `${t.gender}|${t.age}`, g = by.get(k) ?? { age: t.age, gender: t.gender, top: [], second: new Map<string, number[]>() };
    if (tier.tier === 1) g.top.push(t.rating); else g.second.set(tier.group, [...(g.second.get(tier.group) ?? []), t.rating]);
    by.set(k, g);
  }
  const groups = [...by.values()].filter((g) => g.top.length).sort((a, b) => a.gender.localeCompare(b.gender) || Number(a.age.slice(1)) - Number(b.age.slice(1)));
  if (!groups.length) return undefined;
  const out: LeagueTiers = { rows: [], secondGroups: 0, secondBelow: 0, secondTeams: 0, secondAbove: 0, gap: 0 };
  const gaps: number[] = [];
  for (const g of groups) {
    const top = median(g.top), all = [...g.second.values()].flat();
    const second = [...g.second].map(([name, v]) => ({ name, median: median(v), teams: v.length })).sort((a, b) => b.median - a.median);
    out.rows.push({ age: g.age, gender: g.gender, top: { median: top, teams: g.top.length }, second });
    out.secondGroups += second.length; out.secondBelow += second.filter((c) => c.median < top).length;
    out.secondTeams += all.length; out.secondAbove += all.filter((r) => r >= top).length;
    if (all.length) gaps.push(top - median(all));
  }
  out.gap = gaps.length ? median(gaps) : 0;
  return out;
}

/** Leagues with a rankings view (shown in the Leagues menu) */
export const RANKED_LOCAL_LEAGUES = ["socal-soccer-league", "norcal-premier", "coast-soccer-league"];

/** CSL seasons by event name ("Coast Soccer League 2026-27 Fall") */
function cslSeason(data: DataSet): { season: string; events: string[] } | null {
  const names = [...new Set(data.games.map((g) => g.tournamentName).filter((n) => n?.startsWith("Coast Soccer League ")))];
  const season = names.map((n) => n.match(/(\d{4}-\d{2})/)?.[1]).filter(Boolean).sort().at(-1);
  return season ? { season: season!, events: names.filter((n) => n.includes(season!)) } : null;
}

const cache = new WeakMap<DataSet, Map<string, LeagueRankings | null>>();

/** "U13B BU13 - F1 Central" → "BU13 - F1 Central"; "U9B Bronze Central - Region 6" → "Bronze Central - Region 6" */
const cleanDivision = (d: string) => d.replace(/^U\d{1,2}[BG]\s+/, "").trim();
const levelOf = (division: string | null) =>
  !division ? null : division.match(/\bF\d\b/)?.[0]
    ?? division.match(/^(Premier|Gold|Silver|Bronze|Copper|Elite|Classic|Select|Champions)\b/i)?.[1]
    ?? division.match(/^(Division \d)\b/)?.[1] ?? null;

export function getLeagueRankings(slug: string): LeagueRankings | null {
  const data = getDataSet();
  let byLeague = cache.get(data);
  if (!byLeague) { byLeague = new Map(); cache.set(data, byLeague); }
  if (byLeague.has(slug)) return byLeague.get(slug)!;

  const def = LEAGUES.find((l) => l.slug === slug);
  const csl = slug === "coast-soccer-league" ? cslSeason(data) : null;
  const events = def?.events ?? [];
  const season = csl?.season ?? events.map(([, s]) => s).sort().at(-1);
  if (!def || !season) { byLeague.set(slug, null); return null; }
  const current = csl ? [] : events.filter(([, s]) => s === season);
  const eventNames = new Set(csl ? csl.events : current.map(([, , name]) => name));

  // division of each team: league event schedules by team id; CSL by team name
  const divisionByGs = new Map<number, string>();
  const divisionByName = new Map<string, string>();
  const leagueAgeByGs = new Map<number, { age: string; gender: "Boys" | "Girls" }>();
  if (csl) {
    const file = path.join(process.cwd(), "data", "site", "league-divisions.json");
    const [start] = season.split("-");
    try {
      const all = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<string, Record<string, string>>>;
      for (const [name, division] of Object.entries(all["coast-soccer-league"]?.[start] ?? {})) divisionByName.set(name, division);
    } catch { /* none */ }
  }
  for (const [id] of current) {
    const file = path.join(process.cwd(), "data", "site", "schedules", "games", `${id}.json`);
    if (!fs.existsSync(file)) continue;
    for (const g of JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ division?: string; homeTeamId: number; awayTeamId: number }>) {
      if (!g.division) continue;
      divisionByGs.set(g.homeTeamId, cleanDivision(g.division));
      divisionByGs.set(g.awayTeamId, cleanDivision(g.division));
      const a = g.division.match(/^(U\d{1,2})([BG])\s/);
      if (a) for (const id of [g.homeTeamId, g.awayTeamId]) leagueAgeByGs.set(id, { age: a[1], gender: a[2] === "B" ? "Boys" : "Girls" });
    }
  }

  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const rating = new Map(data.rankings.map((r) => [r.teamId, r.score]));
  const record = new Map<number, { w: number; d: number; l: number }>();
  for (const g of data.games) {
    if (!eventNames.has(g.tournamentName)) continue;
    for (const [me, a, b] of [[g.team1Id, g.team1Score, g.team2Score], [g.team2Id, g.team2Score, g.team1Score]]) {
      const r = record.get(me) ?? { w: 0, d: 0, l: 0 };
      if (a > b) r.w++; else if (a < b) r.l++; else r.d++;
      record.set(me, r);
    }
  }

  // the West rankings' own order (same as src/lib/socal.ts)
  const west = new Map<string, number[]>();
  for (const t of data.teams) if (isListedTeam(t)) west.set(`${t.ageGroup}|${t.gender}`, [...(west.get(`${t.ageGroup}|${t.gender}`) ?? []), t.id]);
  const westRank = new Map<number, number>();
  for (const ids of west.values()) ids.sort((a, b) => (rating.get(b) ?? 0) - (rating.get(a) ?? 0)).forEach((id, i) => westRank.set(id, i + 1));

  const groups = new Map<string, LeagueRankRow[]>();
  const tierTeams: Parameters<typeof computeTiers>[0] = [];
  let unrated = 0;
  const visiting = getVisitingIds();
  for (const [id, r] of record) {
    const t = teamById.get(id);
    // the site's teams, plus out-of-state league teams that played its events (src/lib/scope.ts)
    if (!t || !(inScopeState(t.state) || visiting.has(id))) continue;
    const score = rating.get(id);
    if (score === undefined) { unrated++; continue; }
    const key = `${t.ageGroup}|${t.gender}`;
    const rows = groups.get(key) ?? [];
    rows.push({
      rank: 0, teamId: id, name: t.name, club: t.club, ageGroup: t.ageGroup, gender: t.gender, rating: score,
      division: (t.extTeamId !== undefined ? divisionByGs.get(t.extTeamId) : undefined)
        ?? divisionByName.get((t.sourceName ?? "").trim()) ?? null,
      level: null,
      ...r, westListed: !!t.rankable, westRank: westRank.get(id) ?? null,
    });
    groups.set(key, rows);
    const own = t.extTeamId !== undefined ? leagueAgeByGs.get(t.extTeamId) : undefined;
    if (own) tierTeams.push({ ...own, rating: score, division: rows[rows.length - 1].division });
  }
  const tiered = TIERED.has(slug);
  for (const rows of groups.values()) {
    for (const r of rows) { const tier = tiered ? tierOf(r.division) : null; r.level = tiered ? (tier && `Premier ${tier.tier}`) : levelOf(r.division); }
    rows.sort((a, b) => b.rating - a.rating);
    rows.forEach((r, i) => { r.rank = i + 1; });
  }
  const tiers = tiered ? computeTiers(tierTeams) : undefined;
  const result: LeagueRankings = { season, events: [...eventNames], groups, unrated, ...(tiers ? { tiers } : {}) };
  byLeague.set(slug, result);
  return result;
}
