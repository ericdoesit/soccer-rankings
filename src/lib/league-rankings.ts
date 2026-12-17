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
  /** flight level for filtering: SoCal "F1"–"F4", NorCal "Premier" / "Gold" / "Silver" / "Bronze" */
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
  }
  for (const rows of groups.values()) {
    for (const r of rows) r.level = levelOf(r.division);
    rows.sort((a, b) => b.rating - a.rating);
    rows.forEach((r, i) => { r.rank = i + 1; });
  }
  const result = { season, events: [...eventNames], groups, unrated };
  byLeague.set(slug, result);
  return result;
}
