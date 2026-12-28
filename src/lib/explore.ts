/**
 * Browse hierarchy: Area (state, with California split into Cal South / Cal
 * North) → Leagues → Clubs → Teams by age and gender.
 *
 * Built once per loaded dataset from the snapshot:
 *  - a competition is every distinct event name in the games
 *  - it is a league when it runs longer than a tournament weekend (> 45 days
 *    between first and last game), is a known league (directory/leagues.ts) or
 *    its event is marked a league (data/site/event-kinds.json); names with "Cup" are cups
 *  - seasons of one league ("SOCAL Fall League 2025 - 2026", "… 2026 - 2027")
 *    are grouped by the name with years removed
 *  - a league shows in an area when ≥ 8 of its teams (latest season) are from it
 *  - clubs come only from verified club data (club directories, league club
 *    lists, club-name matches), never from guessing at a team name
 */
import * as fs from "fs";
import * as path from "path";
import { getDataSet, homeRankLabel, isListedTeam, type DataSet, type Team } from "./data";
import { ASSOCIATIONS, STATE_NAMES, type WestState } from "./directory/geo";
import { LEAGUES, type LeagueDef } from "./directory/leagues";
import { slugify } from "./directory/normalize";
import { seasonEndYear } from "./directory/team-names";
import { clubMatcher } from "./directory/club-match";
import { normalizeWebsite } from "./directory/url";
import { coachFor, coachHintFor } from "./team-coaches";
import { isRealClub, tidyEventName } from "./names";
import { SCOPE, inScopeState } from "./scope";

export interface Area { code: string; slug: string; name: string; short: string }

/** Association code → browse area. California is two areas (Cal South / Cal North). */
export const AREAS: Area[] = Object.entries(ASSOCIATIONS).map(([code, [state, cup]]) => ({
  code,
  slug: cup.toLowerCase(),
  name: code === "CAS" ? "Cal South" : code === "CAN" ? "Cal North" : STATE_NAMES[state as WestState],
  short: cup,
})).sort((a, b) => a.name.localeCompare(b.name));
const AREA_BY_CODE = new Map(AREAS.map((a) => [a.code, a]));
export const areaBySlug = (slug: string) => AREAS.find((a) => a.slug === slug.toLowerCase()) ?? null;
export const areaByCode = (code: string) => AREA_BY_CODE.get(code) ?? null;

export const AGE_ORDER = ["U6", "U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19", "U20"];

export interface TeamRow {
  id: number; name: string; ageGroup: string; gender: "Boys" | "Girls";
  rank: number | null; score: number | null; wins: number; losses: number; draws: number;
  lastPlayed: string;
  leagues: string[]; // league slugs, latest season
  /** the club location (chapter) the team belongs to, from data/seed/club-locations.json */
  location?: string | null;
  /** head coach from data/seed/team-coaches.json */
  coach?: string | null;
  /** a surname from the team's registered names, shown as a guess when no coach is confirmed */
  coachHint?: string | null;
}
export interface ClubRow {
  slug: string; name: string; area: Area | null; teams: TeamRow[];
  leagues: string[]; ranked: number; bestRank: number | null;
  website: string | null; city: string | null;
  /** leagues whose own member list names this club (league-clubs files with a "league" key) */
  memberOf: string[];

  /** clubs with several locations (data/seed/club-locations.json); empty for single-site clubs */
  locations: Array<{ name: string; area: string | null; teams: number }>;
  locationSource: string | null;
}

/** Label for a team at a multi-location club that no location matches but a club-wide program does */
export const CLUB_WIDE = "Club-wide programs";
/** …and for one that matches neither */
export const OTHER_LOCATION = "Location not given";
export interface LeagueRow {
  slug: string; name: string; kind: "league" | "cup"; tier: string | null; def: LeagueDef | null;
  seasons: Array<{ season: string; events: string[]; teamIds: Set<number> }>;
  /** latest season's teams */
  teamIds: Set<number>;
  clubs: Map<string, number[]>; // club slug → team ids (latest season)
  areaCounts: Map<string, number>;
}

interface ExploreIndex {
  leagues: Map<string, LeagueRow>;
  clubs: Map<string, ClubRow>;
  clubSlugByName: Map<string, string>;
  areaStats: Map<string, { leagues: LeagueRow[]; clubs: ClubRow[]; teams: number; ranked: number }>;
  teamRow: Map<number, TeamRow>;
  clubOfTeam: Map<number, string>;
  /** club slug → location of a team name, for multi-location clubs */
  locate: Map<string, (teamName: string) => string>;
  /** West rank among listed teams of the same age group + gender (as on /rankings) */
  listedRank: Map<number, number>;
}
const cache = new WeakMap<DataSet, ExploreIndex>();

function eventKinds(): Map<string, { id: number; league: boolean }> {
  const out = new Map<string, { id: number; league: boolean }>();
  for (const e of readJson<Array<{ id: number; name: string; league: boolean }>>("data/site/event-kinds.json", []))
    out.set(tidyEventName(e.name), { id: e.id, league: e.league });
  return out;
}

/** "SOCAL Fall League 2025 - 2026" → "SOCAL Fall League"; "25/26 Girls Academy League" → "Girls Academy League" */
function stripSeason(name: string): string {
  return name
    .replace(/\b(19|20)\d{2}\s*[-/–]\s*(19|20)?\d{2}\b/g, " ")
    .replace(/\b\d{2}\s*[-/]\s*\d{2}\b/g, " ")
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/^\s*(fall|spring|winter|summer)\s+|\s+(fall|spring|winter|summer)\s*$/gi, " ")
    .replace(/\s*\|\s*|\s+I\s+(?=\S)|\s+I$/g, " ")
    .replace(/\s+[-–]\s*$|^\s*[-–]\s+/g, " ")
    .replace(/\s+/g, " ").trim();
}

/** Event-name patterns that belong to a known league (State Cup rounds are separate events) */
const NAME_ALIASES: Array<[RegExp, LeagueDef]> = ([
  [/norcal state cup|cal north state cup/i, "cal-north-state-cup"],
  [/socal state cup|cal south state cup/i, "cal-south-state-cup"],
  [/norcal premier (fall|spring) league/i, "norcal-premier"],
  [/socal fall league/i, "socal-soccer-league"],
  [/^npsl\b/i, "north-puget-sound-league"],
  [/\bwpl\b(?!.*eastern)/i, "wpl"],
  [/^nevada state league\b/i, "nevada-state-league"],
  [/^lv club soccer league\b/i, "lv-club-soccer-league"],
  [/^gbysl select\b/i, "gbysl-select"],
  [/^nevada south youth soccer league\b/i, "nevada-south-ysl"],
  [/^ecnl rl\b/i, "ecnl-rl"],
  [/^ecnl boys\b/i, "ecnl-boys"],
  [/^ecnl girls\b/i, "ecnl-girls"],
  [/^elite academy league ea2\b/i, "ea2"],
  [/^elite academy league\b/i, "eal"],
  [/^mls next academy division\b/i, "mls-next-ad"],
  [/^usl academy\b/i, "usl-academy"],
] as Array<[RegExp, string]>).map(([re, slug]) => [re, LEAGUES.find((l) => l.slug === slug)!] as [RegExp, LeagueDef]).filter(([, d]) => d);

/** the league page an event belongs to ("SOCAL Fall League 2026 - 2027" → socal-soccer-league), if it is one */
export function leagueSlugForEvent(name: string): string | null { return NAME_ALIASES.find(([re]) => re.test(name))?.[1].slug ?? null; }

/** Teams with no game in this many days are left off club pages and counts. */
const ACTIVE_DAYS = 455;

function build(data: DataSet): ExploreIndex {
  const { teams, games, rankings } = data;
  const teamById = new Map<number, Team>(teams.map((t) => [t.id, t]));
  const rankBy = new Map(rankings.map((r) => [r.teamId, r]));
  // Rank shown on club pages: position among listed West teams of the same age group
  // and gender (as on /rankings). Listed = passes the ranking hurdles (data.ts RANK_RULES).
  const listedRank = new Map<number, number>();
  {
    const groups = new Map<string, Array<{ id: number; score: number }>>();
    // in the order of the ratings list, so equal ratings are numbered as on /rankings
    for (const r of rankings) {
      const t = teamById.get(r.teamId);
      if (!t || !isListedTeam(t)) continue;
      const k = `${t.ageGroup}|${t.gender}`;
      groups.set(k, [...(groups.get(k) ?? []), { id: t.id, score: r.score }]);
    }
    for (const g of groups.values()) g.sort((a, b) => b.score - a.score).forEach((x, i) => listedRank.set(x.id, i + 1));
  }
  const frontier = eventKinds();
  const lastPlayed = new Map<number, string>();
  for (const g of games) for (const id of [g.team1Id, g.team2Id]) if (g.date && g.date > (lastPlayed.get(id) ?? "")) lastPlayed.set(id, g.date);
  const activeSince = new Date(Date.now() - ACTIVE_DAYS * 864e5).toISOString().slice(0, 10);

  // Known leagues by event id and by event name
  const defByEventId = new Map<number, LeagueDef>();
  const defByEventName = new Map<string, LeagueDef>();
  for (const def of LEAGUES) for (const [id, , name] of def.events ?? []) { defByEventId.set(id, def); defByEventName.set(name, def); }

  // Competitions by event name
  const comps = new Map<string, { first: string; last: string; teamIds: Set<number> }>();
  for (const g of games) {
    if (!g.tournamentName || g.status !== "completed") continue;
    const c = comps.get(g.tournamentName) ?? { first: g.date || "9999", last: g.date || "0000", teamIds: new Set<number>() };
    if (g.date) { if (g.date < c.first) c.first = g.date; if (g.date > c.last) c.last = g.date; }
    c.teamIds.add(g.team1Id); c.teamIds.add(g.team2Id);
    comps.set(g.tournamentName, c);
  }

  const leagues = new Map<string, LeagueRow>();
  for (const [name, c] of comps) {
    const fe = frontier.get(name);
    const def = defByEventName.get(name) ?? (fe ? defByEventId.get(fe.id) : undefined) ??
      NAME_ALIASES.find(([re]) => re.test(name))?.[1] ?? null;
    const days = c.first < "9999" && c.last > "0000" ? (Date.parse(c.last) - Date.parse(c.first)) / 864e5 : 0;
    const isCup = def?.tier === "CUP" || /\bcup\b/i.test(name);
    const isLeague = !!def || fe?.league || days > 45;
    if (!isLeague) continue;
    const base = def?.name ?? stripSeason(name);
    const slug = def?.slug ?? slugify(base);
    if (!slug) continue;
    const season = c.last > "0000" ? `${seasonEndYear(new Date(c.last)) - 1}-${String(seasonEndYear(new Date(c.last))).slice(2)}` : "unknown";
    const row = leagues.get(slug) ?? {
      slug, name: base, kind: isCup ? "cup" : "league", tier: def?.tier ?? null, def,
      seasons: [], teamIds: new Set<number>(), clubs: new Map(), areaCounts: new Map(),
    } as LeagueRow;
    let s = row.seasons.find((x) => x.season === season);
    if (!s) { s = { season, events: [], teamIds: new Set() }; row.seasons.push(s); }
    s.events.push(name);
    for (const id of c.teamIds) s.teamIds.add(id);
    leagues.set(slug, row);
  }

  // Clubs from verified team data
  const clubs = new Map<string, ClubRow>();
  const clubSlugByName = new Map<string, string>();
  const clubAreaVotes = new Map<string, Map<string, number>>();
  for (const t of teams) {
    if (!t.clubVerified || !isRealClub(t.club) || t.region !== "Region4" || t.ageGroup === "U19+") continue;
    if ((lastPlayed.get(t.id) ?? "") < activeSince) continue;
    const key = t.club.toLowerCase();
    let slug = clubSlugByName.get(key);
    if (!slug) {
      slug = slugify(t.club);
      if (clubs.has(slug)) slug = `${slug}-${t.state.toLowerCase()}`;
      clubSlugByName.set(key, slug);
      clubs.set(slug, { slug, name: t.club, area: null, teams: [], leagues: [], ranked: 0, bestRank: null, website: null, city: null, memberOf: [], locations: [], locationSource: null });
    }
    const r = rankBy.get(t.id);
    clubs.get(slug)!.teams.push({
      id: t.id, name: t.name, ageGroup: t.ageGroup, gender: t.gender, coach: coachFor(t.extTeamId), coachHint: coachHintFor(t.extTeamId),
      rank: listedRank.get(t.id) ?? null, score: r?.score ?? null, wins: r?.wins ?? 0, losses: r?.losses ?? 0, draws: r?.draws ?? 0, lastPlayed: lastPlayed.get(t.id) ?? "", leagues: [],
    });
    const v = clubAreaVotes.get(slug) ?? new Map<string, number>();
    v.set(t.state, (v.get(t.state) ?? 0) + 1);
    clubAreaVotes.set(slug, v);
  }
  for (const [slug, v] of clubAreaVotes) {
    const top = [...v].sort((a, b) => b[1] - a[1])[0][0];
    const club = clubs.get(slug)!;
    club.area = areaByCode(top);
    club.ranked = club.teams.filter((t) => t.rank !== null).length;
    club.bestRank = club.teams.reduce<number | null>((m, t) => (t.rank !== null && (m === null || t.rank < m) ? t.rank : m), null);
  }
  attachClubInfo(clubs, teams);
  const locate = attachLocations(clubs);
  const teamRow = new Map<number, TeamRow>();
  for (const c of clubs.values()) for (const t of c.teams) teamRow.set(t.id, t);
  const clubOfTeam = new Map<number, string>();
  for (const c of clubs.values()) for (const t of c.teams) clubOfTeam.set(t.id, c.slug);

  // Latest season per league; membership, clubs, areas
  for (const l of leagues.values()) {
    l.seasons.sort((a, b) => b.season.localeCompare(a.season));
    l.teamIds = l.seasons[0].teamIds;
    for (const id of l.teamIds) {
      const t = teamById.get(id);
      if (t?.region === "Region4") l.areaCounts.set(t.state, (l.areaCounts.get(t.state) ?? 0) + 1);
      const cs = clubOfTeam.get(id);
      if (cs) {
        l.clubs.set(cs, [...(l.clubs.get(cs) ?? []), id]);
        teamRow.get(id)!.leagues.push(l.slug);
      }
    }
  }
  for (const c of clubs.values()) c.leagues = [...new Set(c.teams.flatMap((t) => t.leagues))];

  const areaStats = new Map<string, { leagues: LeagueRow[]; clubs: ClubRow[]; teams: number; ranked: number }>();
  const areaTeams = teams.filter((t) => t.region === "Region4" && t.ageGroup !== "U19+" && (lastPlayed.get(t.id) ?? "") >= activeSince);
  for (const a of AREAS) {
    const ls = [...leagues.values()].filter((l) => (l.areaCounts.get(a.code) ?? 0) >= 8);
    const cs = [...clubs.values()].filter((c) => c.area?.code === a.code);
    areaStats.set(a.code, {
      leagues: ls, clubs: cs,
      // every team of the area, with or without a known club
      teams: areaTeams.filter((t) => t.state === a.code).length,
      ranked: areaTeams.filter((t) => t.state === a.code && listedRank.has(t.id)).length,
    });
  }
  return { leagues, clubs, clubSlugByName, areaStats, teamRow, clubOfTeam, locate, listedRank };
}

/** data/site/club-locations.json: which location (chapter) each team of a multi-location club belongs to */
function attachLocations(clubs: Map<string, ClubRow>): Map<string, (teamName: string) => string> {
  const locate = new Map<string, (teamName: string) => string>();
  type Entry = { fromClubSite?: boolean; locations: Array<{ name: string; area?: string; match: string }>; programs?: string };
  const table = readJson<Record<string, Entry | string>>("data/site/club-locations.json", {});
  const byName = new Map(Object.entries(table).filter(([k, v]) => !k.startsWith("_") && typeof v === "object").map(([k, v]) => [k.toLowerCase(), v as Entry]));
  for (const club of clubs.values()) {
    const e = byName.get(club.name.toLowerCase());
    if (!e) continue;
    const locs = e.locations.map((l) => ({ ...l, re: new RegExp(l.match, "i") }));
    const programs = e.programs ? new RegExp(e.programs, "i") : null;
    const clubRe = new RegExp(club.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const find = (teamName: string) => {
      const rest = teamName.replace(clubRe, " ");
      return locs.find((l) => l.re.test(rest))?.name ?? (programs?.test(rest) ? CLUB_WIDE : OTHER_LOCATION);
    };
    locate.set(club.slug, find);
    const counts = new Map<string, number>();
    for (const t of club.teams) {
      t.location = find(t.name);
      counts.set(t.location, (counts.get(t.location) ?? 0) + 1);
    }
    club.locations = [
      ...locs.map((l) => ({ name: l.name, area: l.area ?? null, teams: counts.get(l.name) ?? 0 })),
      ...[CLUB_WIDE, OTHER_LOCATION].filter((n) => counts.has(n)).map((n) => ({ name: n, area: null, teams: counts.get(n)! })),
    ];
    club.locationSource = e.fromClubSite ? "club" : null;
  }
  return locate;
}

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), file), "utf-8")) as T; } catch { return fallback; }
}

/**
 * Website and city for each club:
 *  - league club pages (data/site/club-pages.json), joined by team id (exact)
 *  - association member-club lists (data/site/club-lists/*.json), matched by name within the state
 *  - data/site/club-websites.json: websites found by searching, override the above
 */
function attachClubInfo(clubs: Map<string, ClubRow>, teams: Team[]) {
  // website: null means "checked, no working site": don't show the league's dead link;
  // a record without a website key is a city-only note and overrides nothing
  const overrides = new Map(readJson<Array<{ orgId?: number; name: string; website?: string | null }>>("data/site/club-websites.json", [])
    .filter((o) => o.website !== undefined)
    .map((o) => [o.orgId ?? o.name.toLowerCase(), o.website as string | null] as [number | string, string | null]));
  const pick = (key: number | string, fallback: string | null | undefined) => (overrides.has(key) ? overrides.get(key) : fallback);
  const extIdOf = new Map(teams.map((t) => [t.id, t.extTeamId]));

  const pages = readJson<Array<{ orgId: number; name: string; city: string | null; website: string | null; teams: number[] }>>(
    "data/site/club-pages.json", []);
  const pageByTeam = new Map<number, (typeof pages)[number]>();
  for (const c of pages) for (const id of c.teams) pageByTeam.set(id, c);
  for (const club of clubs.values()) {
    const votes = new Map<(typeof pages)[number], number>();
    for (const t of club.teams) { const c = pageByTeam.get(extIdOf.get(t.id) ?? -1); if (c) votes.set(c, (votes.get(c) ?? 0) + 1); }
    const best = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!best) continue;
    club.website = normalizeWebsite(pick(best.orgId, best.website));
    club.city = best.city;
  }

  const dir = path.join(process.cwd(), "data", "site", "club-lists");
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith(".json")) : []) {
    const list = readJson<{ association: string; league?: string; clubs: Array<{ name: string; area?: string; city?: string; website?: string | null; association?: string }> }>(
      path.join("data", "site", "club-lists", f), { association: "", clubs: [] });
    // entries may carry their own state (SoCal League has Nevada clubs)
    const byAssoc = new Map<string, { matcher: ReturnType<typeof clubMatcher>; byName: Map<string, ClubRow> }>();
    const forAssoc = (code: string) => {
      let m = byAssoc.get(code);
      if (!m) {
        const inState = [...clubs.values()].filter((c) => c.area?.code === code);
        m = { matcher: clubMatcher(inState.map((c) => c.name)), byName: new Map(inState.map((c) => [c.name, c])) };
        byAssoc.set(code, m);
      }
      return m;
    };
    for (const entry of list.clubs) {
      const { matcher, byName } = forAssoc(entry.association ?? list.association);
      const hit = matcher.match(entry.name);
      const club = hit ? byName.get(hit) : undefined;
      if (!club) continue;
      if (list.league && !club.memberOf.includes(list.league)) club.memberOf.push(list.league);
      if (club.website || !entry.website) { if (!club.city) club.city = entry.city ?? entry.area ?? null; continue; }
      club.website = normalizeWebsite(pick(entry.name.toLowerCase(), entry.website));
      club.city = entry.city ?? entry.area ?? null;
    }
  }

  // a website listed under the club's own name applies even when no league list names the club
  for (const club of clubs.values()) {
    const key = club.name.toLowerCase();
    if (!overrides.has(key) || club.website === overrides.get(key)) continue;
    club.website = normalizeWebsite(overrides.get(key));
  }
  // …and a city given there ("AYSO S1 Alliance": Inglewood) replaces the league list's
  for (const o of readJson<Array<{ name: string; city?: string }>>("data/site/club-websites.json", [])) {
    if (!o.city) continue;
    const slug = [...clubs.values()].find((c) => c.name.toLowerCase() === o.name.toLowerCase());
    if (slug) slug.city = o.city;
  }
}

/** Newest modification time of the club-info files, so new lists show up without a restart. */
function sourcesStamp(): number {
  let t = 0;
  const files = ["data/site/club-pages.json", "data/site/club-websites.json", "data/site/club-locations.json", "data/site/team-coaches.json", "data/site/coach-hints.json"];
  const dir = path.join(process.cwd(), "data", "site", "club-lists");
  try { for (const f of fs.readdirSync(dir)) files.push(path.join("data", "site", "club-lists", f)); } catch { /* none */ }
  for (const f of files) { try { t = Math.max(t, fs.statSync(path.join(process.cwd(), f)).mtimeMs); } catch { /* missing */ } }
  return t;
}
let lastCheck = 0, lastStamp = 0;

function index(): ExploreIndex {
  const data = getDataSet();
  if (Date.now() - lastCheck > 60_000) {
    lastCheck = Date.now();
    const stamp = sourcesStamp();
    if (stamp !== lastStamp) { lastStamp = stamp; cache.delete(data); }
  }
  let ix = cache.get(data);
  if (!ix) { ix = build(data); cache.set(data, ix); }
  return ix;
}

const TIER_ORDER: Record<string, number> = { L1: 1, L2: 2, L3: 3, L4: 4, L5: 5, CUP: 8 };
export const sortLeagues = (ls: LeagueRow[], areaCode?: string) => [...ls].sort((a, b) =>
  (a.kind === b.kind ? 0 : a.kind === "league" ? -1 : 1) ||
  (TIER_ORDER[a.tier ?? ""] ?? 6) - (TIER_ORDER[b.tier ?? ""] ?? 6) ||
  (areaCode ? (b.areaCounts.get(areaCode) ?? 0) - (a.areaCounts.get(areaCode) ?? 0) : b.teamIds.size - a.teamIds.size));

/** the areas the site shows (src/lib/scope.ts) */
export function getAreas() {
  const ix = index();
  return AREAS.filter((a) => inScopeState(a.code)).map((a) => ({ area: a, ...ix.areaStats.get(a.code)! }));
}
export function getArea(slug: string) {
  const a = areaBySlug(slug);
  if (!a) return null;
  return { area: a, ...index().areaStats.get(a.code)! };
}
export function getLeague(slug: string) { return index().leagues.get(slug) ?? null; }
/** every league / cup page slug (for scripts/build-precomputed.ts) */
export function getLeagueSlugs() { return [...index().leagues.keys()]; }
export function getLeagueName(slug: string) { return index().leagues.get(slug)?.name ?? slug; }
export function getClubRow(slugOrName: string) {
  const ix = index();
  return ix.clubs.get(slugOrName) ?? ix.clubs.get(ix.clubSlugByName.get(slugOrName.toLowerCase()) ?? "") ?? null;
}
/** The club page and location of a team, for teams of clubs we list */
export function getTeamClubInfo(teamId: number, clubName: string, teamName: string) {
  const ix = index();
  // teams on the club page, or older ones (last season's copy) by the club's name
  const slug = ix.clubOfTeam.get(teamId) ?? ix.clubSlugByName.get(clubName.toLowerCase());
  const club = slug ? ix.clubs.get(slug) : undefined;
  if (!club) return null;
  const location = ix.teamRow.get(teamId)?.location ?? ix.locate.get(club.slug)?.(teamName) ?? null;
  return { slug: club.slug, name: club.name, location, area: club.locations.find((l) => l.name === location)?.area ?? null };
}
export function getListedRank(teamId: number): number | null { return index().listedRank.get(teamId) ?? null; }
/** the State Ranking column: the team's rank in its own state ("CA #26", "AZ #25"), or null when it has none */
export function stateRankLabel(teamId: number): string | null {
  const rank = getListedRank(teamId);
  return rank !== null ? `${SCOPE.code} #${rank}` : homeRankLabel(teamId);
}
export function clubSlugFor(name: string) { return index().clubSlugByName.get(name.toLowerCase()) ?? null; }
