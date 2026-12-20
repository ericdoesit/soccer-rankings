/**
 * Games scheduled for upcoming events (data/site/upcoming-games.json, exported from collected event
 * schedules by scripts/import-schedule-xlsx.py and scripts/pipeline/export-site-data.ts) and their
 * win / draw / loss chances from the same model as the event predictions (src/lib/predict.ts).
 */
import fs from "fs";
import path from "path";
import { getDataSet, getHomeRank } from "./data";
import { AGE_ORDER, clubSlugFor, getListedRank } from "./explore";
import { outcomeModel, type Outcome } from "./predict";

export interface ScheduledGame {
  id: number; date: string; time: string; home: string; away: string;
  location: string; division: string; event: string;
  homeTeamId: number | null; awayTeamId: number | null;
}

const FILE = path.join(process.cwd(), "data", "site", "upcoming-games.json");
let cached: { mtime: number; games: ScheduledGame[] } | null = null;

/** every scheduled game, soonest first (re-read when the file changes) */
export function getScheduledGames(): ScheduledGame[] {
  try {
    const mtime = fs.statSync(FILE).mtimeMs;
    if (!cached || cached.mtime !== mtime) cached = { mtime, games: JSON.parse(fs.readFileSync(FILE, "utf8")) as ScheduledGame[] };
    return cached.games;
  } catch { return []; }
}

let counts: { games: ScheduledGame[]; byEvent: Map<string, number> } | null = null;
function eventCounts(): Map<string, number> {
  const games = getScheduledGames();
  if (!counts || counts.games !== games) {
    const byEvent = new Map<string, number>();
    for (const g of games) { const k = g.event.trim().toLowerCase(); byEvent.set(k, (byEvent.get(k) ?? 0) + 1); }
    counts = { games, byEvent };
  }
  return counts.byEvent;
}

/** the schedule's event name is the event name without its age suffix: "SOCAL State Cup 2027 - Youngers" for "… - Youngers - U7 - U14" */
const sameEvent = (eventName: string, scheduled: string) =>
  scheduled === eventName || eventName.startsWith(`${scheduled} -`) || scheduled.startsWith(`${eventName} -`);

/** how many scheduled games an event has (0 when its schedule isn't collected) */
export function scheduledGameCount(eventName: string): number {
  const name = eventName.trim().toLowerCase();
  let n = 0;
  for (const [ev, c] of eventCounts()) if (sameEvent(name, ev)) n += c;
  return n;
}

/** scheduled games of one event, in schedule order (date, time, match number) */
export function scheduledGamesForEvent(eventName: string): ScheduledGame[] {
  const name = eventName.trim().toLowerCase();
  return getScheduledGames().filter((g) => sameEvent(name, g.event.trim().toLowerCase()));
}

type Model = { data: unknown; rating: Map<number, number>; fn: (a: number, b: number) => Outcome };
let model: Model | null = null;
function getModel(): Model {
  const ds = getDataSet();
  if (!model || model.data !== ds) {
    const rating = new Map(ds.rankings.map((r) => [r.teamId, r.score]));
    const since = new Date(Date.now() - 455 * 864e5).toISOString().slice(0, 10);
    model = { data: ds, rating, fn: outcomeModel(ds.games.filter((g) => g.status === "completed") as never, rating, since) };
  }
  return model;
}

/** win / draw / loss chances for the home team, or null when a team is unknown or has no rating */
export function scheduledChances(homeTeamId: number | null, awayTeamId: number | null): Outcome | null {
  if (homeTeamId === null || awayTeamId === null) return null;
  const { rating, fn } = getModel();
  const a = rating.get(homeTeamId), b = rating.get(awayTeamId);
  return a === undefined || b === undefined ? null : fn(a, b);
}

/** whether a scheduled game's team is matched to one of our rated teams */
export function hasRating(teamId: number | null): boolean {
  return teamId !== null && getModel().rating.has(teamId);
}

// ---- the event page for a scheduled event: age groups → divisions (flights) → teams and games ----

export interface ScheduledDivisionTeam {
  key: string; name: string; teamId: number | null; club: string | null; clubSlug: string | null;
  rating: number | null; westRank: number | null; homeRank: string | null;
}
export interface ScheduledDivision { label: string; level: string; games: ScheduledGame[]; teams: ScheduledDivisionTeam[]; rated: number }
export interface ScheduledAgeGroup { key: string; gender: "Boys" | "Girls"; ageGroup: string; divisions: ScheduledDivision[] }
export interface ScheduledEventView { games: ScheduledGame[]; teams: number; divisions: number; groups: ScheduledAgeGroup[] }

/** "Boys U10 Elite Cup II" → gender, age group and flight */
function parseDivision(division: string) {
  const m = /^(Boys|Girls)\s+(U\d+)\s*(.*)$/i.exec(division.trim());
  return m ? { gender: (m[1] === "Girls" ? "Girls" : "Boys") as "Boys" | "Girls", ageGroup: m[2].toUpperCase(), level: m[3].trim() }
    : { gender: "Boys" as const, ageGroup: division.trim(), level: "" };
}
/** flights, top to bottom (Super Cup → Classic Cup); a flight's II comes right after it */
const FLIGHT_ORDER = ["super cup", "elite cup", "premier cup", "classic cup"];
const flightRank = (level: string) => {
  const i = FLIGHT_ORDER.indexOf(level.toLowerCase().replace(/\s+ii$/, ""));
  return i < 0 ? 999 : i * 10 + (/\sii$/i.test(level) ? 1 : 0);
};
const ageIdx = (a: string) => { const i = AGE_ORDER.indexOf(a); return i < 0 ? 99 : i; };

/** the event organized like a tournament page: one section per age group, a card per flight with its teams and games */
export function scheduledEventView(eventName: string): ScheduledEventView {
  const games = scheduledGamesForEvent(eventName);
  const ds = getDataSet();
  const teamById = new Map(ds.teams.map((t) => [t.id, t]));
  const rating = getModel().rating;
  const byDiv = new Map<string, ScheduledGame[]>();
  for (const g of games) byDiv.set(g.division, [...(byDiv.get(g.division) ?? []), g]);
  const groups = new Map<string, ScheduledAgeGroup>();
  const seen = new Set<string>();
  for (const [label, list] of byDiv) {
    const { gender, ageGroup, level } = parseDivision(label);
    // teams: the schedule's names, matched to our teams where we can (most appearances win a tie); best rating first
    const sides = new Map<string, Map<number, number>>();
    for (const g of list) for (const [name, id] of [[g.home, g.homeTeamId], [g.away, g.awayTeamId]] as const) {
      const ids = sides.get(name) ?? new Map<number, number>();
      if (id !== null) ids.set(id, (ids.get(id) ?? 0) + 1);
      sides.set(name, ids);
    }
    const teams: ScheduledDivisionTeam[] = [...sides].map(([name, ids]) => {
      const id = ids.size ? [...ids].sort((a, b) => b[1] - a[1])[0][0] : null;
      const team = id !== null ? teamById.get(id) : undefined;
      const westRank = id !== null ? getListedRank(id) : null;
      const homeRankNum = id !== null && westRank === null ? getHomeRank(id) : null;
      return { key: id !== null ? `id:${id}` : `name:${name}`, name: team?.name ?? name, teamId: id, club: team?.club ?? null,
        clubSlug: team?.clubVerified && team.club ? clubSlugFor(team.club) : null,
        rating: id !== null ? rating.get(id) ?? null : null, westRank, homeRank: homeRankNum !== null && team ? `${team.state} #${homeRankNum}` : null };
    }).sort((a, b) => (a.rating === null && b.rating === null ? 0 : a.rating === null ? 1 : b.rating === null ? -1 : b.rating - a.rating) || a.name.localeCompare(b.name));
    for (const t of teams) seen.add(t.key);
    const key = `${gender}|${ageGroup}`;
    const grp = groups.get(key) ?? { key, gender, ageGroup, divisions: [] };
    grp.divisions.push({ label, level, games: list, teams, rated: list.filter((g) => hasRating(g.homeTeamId) && hasRating(g.awayTeamId)).length });
    groups.set(key, grp);
  }
  const out = [...groups.values()];
  for (const g of out) g.divisions.sort((a, b) => flightRank(a.level) - flightRank(b.level) || a.label.localeCompare(b.label));
  out.sort((a, b) => ageIdx(a.ageGroup) - ageIdx(b.ageGroup) || a.gender.localeCompare(b.gender));
  return { games, teams: seen.size, divisions: out.reduce((n, g) => n + g.divisions.length, 0), groups: out };
}
