import { evidenceWeights } from "./predict";
import { ratingMargin, rankRanges } from "./rank-range";
import * as fs from "fs";
import * as path from "path";
import { leagueName, type RankingResult } from "./ranking/massey";
import { PROGRAMS } from "./directory/program";
import { readPrecomputed } from "./precomputed";
import { SCOPE, inScopeState, isHomeState, playedInScope } from "./scope";

export interface Team {
  id: number;
  name: string;
  club: string;
  state: string;
  region: string;
  ageGroup: string;
  gender: "Boys" | "Girls";
  /** the name as the source wrote it ("COSC Jaguars 2015"); `name` is the display name */
  sourceName?: string;
  /** the team's id in its league registration, when known */
  extTeamId?: number;
  /** ids of earlier seasons' registrations joined into this team */
  otherExtTeamIds?: number[];
  /** true when the club comes from a club directory, a league club list or a club-name match */
  clubVerified?: boolean;
  /** the club is our best match from home fields or sister teams, not named by a source: shown with an asterisk */
  clubLikely?: boolean;
  /** played a tracked competition (src/lib/directory/tracked.ts) in the last 15 months: listed from fewer games */
  tracked?: boolean;
  /** the tracked competitions that qualified it ("N1", "State Cup", …) */
  trackedVia?: string[];
  /** passes every ranking hurdle (see RANK_RULES): listed in rankings */
  rankable?: boolean;
  /** first hurdle it failed, for "unranked" explanations */
  notRankedReason?: string;
  /** elite league it plays in ("ECNL", "MLS NEXT AD", …; directory/program.ts) */
  program?: string;
}

export interface Game {
  id: number;
  team1Id: number;
  team2Id: number;
  team1Score: number;
  team2Score: number;
  date: string;
  tournamentName: string;
  status: "completed" | "forfeited" | "cancelled";
  /** build only (removed before the snapshot is written): the source's own game number, so a
   *  same-day rematch with the same score isn't dropped as a copy */
  sourceKey?: string;
}

export interface RankedTeam extends Team {
  score: number;
  rank: number;
  previousRank: number | null;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  /** how many goals the rating could be off either way, 80% sure (rank-range.ts) */
  margin?: number;
  /** likely best and worst place, where the list is one age group and gender */
  rankRange?: [number, number] | null;
  /** a team from outside the site's scope that played in an in-scope event: its state ("AZ"). Listed without a rank number. */
  visiting?: string;
  /** a visiting team's rank among its own state's listed teams of its age and gender (scope.homeStates) */
  homeRank?: number;
}

export interface TeamDetail extends RankedTeam {
  games: GameWithOpponent[];
}

export interface GameWithOpponent {
  id: number;
  opponentId: number;
  opponentName: string;
  opponentClub: string;
  teamScore: number;
  opponentScore: number;
  date: string;
  tournamentName: string;
  result: "W" | "L" | "D";
}

export interface MatchDetail {
  id: number;
  team1: Team;
  team2: Team;
  team1Score: number;
  team2Score: number;
  date: string;
  tournamentName: string;
  team1Ranking: RankingResult | null;
  team2Ranking: RankingResult | null;
  team1Form: GameWithOpponent[];
  team2Form: GameWithOpponent[];
  h2hGames: Game[];
}


export interface DataSet {
  teams: Team[];
  games: Game[];
  rankings: RankingResult[];
}

let _cache: DataSet | null = null;

// Teams, games and ratings, built ahead and shipped with the data release.
export const SNAPSHOT_FILE = path.join(process.cwd(), "data", "snapshot.json");

export function getDataSet(): DataSet { return getData(); }

/** mtime of the snapshot _cache was read from, and when it was last checked */
let _cacheMtime = 0;
let _checkedAt = 0;

function getData(): DataSet {
  // After `npm run build:data` the running server picks up the new snapshot (checked at
  // most every 10 s). Derived caches are keyed by this object, so they refresh with it.
  if (_cache && _cacheMtime && Date.now() - _checkedAt > 10_000) {
    _checkedAt = Date.now();
    try { if (fs.statSync(SNAPSHOT_FILE).mtimeMs !== _cacheMtime) _cache = null; } catch { /* keep serving */ }
  }
  if (_cache) return _cache;

  if (!fs.existsSync(SNAPSHOT_FILE)) throw new Error("[data] data/snapshot.json not found: run `npm run build` (it downloads the data first)");
  const mtime = fs.statSync(SNAPSHOT_FILE).mtimeMs;
  _cache = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, "utf-8")) as DataSet;
  _cacheMtime = mtime;
  _checkedAt = Date.now();
  return _cache;
}

/** A tracked-competition game in this many days (15 months) lowers the games a team needs to be listed. */
export const TRACKED_DAYS = 455;
/** a competition running longer than this many days is a season-long league (visiting-team rule) */
const VISITING_LEAGUE_DAYS = 60;


/**
 * Hurdles a team must clear to be listed (user decision 2026-11-11): one team can
 * look excellent against weak, isolated competition. Teams that miss a hurdle keep
 * their rating and stay in the directory as unranked.
 */
export const RANK_RULES = {
  /** thin participation / isolated from mainland West competition: rated, in the directory, not ranked */
  excludedStates: new Set(["HI", "WY", "AK"]),
  /** rated games in the last 15 months. Backtest (scripts/backtest-provisional.ts, 2026-11-25, 167K
   *  team-games over three seasons, rated before a cutoff, predicting the six weeks after): from 4 games
   *  a rating predicts a team's next games as well as one built from 20; below 4 it has to be pulled
   *  toward the team's opponents (see FEW_GAMES_WEIGHT). Was 10. */
  minGames: 4,
  /** teams outside the elite/championship competitions (tracked.ts) need more games to list: five games
   *  at one showcase can produce an extreme rating, and those would top the list */
  minGamesOther: 8,
  /** average opponent rating must be above this percentile of its age group + gender */
  minSchedulePercentile: 0.2,
  /** games this season (from Aug 1). A team that hasn't played may have folded, merged or
   *  moved leagues, so its old rating is no longer a current team's. Applies once the
   *  season is two months old (Oct 1), so nobody drops out in the first weeks. */
  minSeasonGames: 1,
  seasonGraceMonths: 2,
  /** U15 and older: high school soccer is in the fall in many West states (NM, MT, NV, OR, …),
   *  when club teams pause, so the check waits until Jan 1 */
  highSchoolGraceMonths: 5,
};

/** Aug 1 that starts the current season, and whether the grace period after it is over. */
export function currentSeason(now = new Date()) {
  const y = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const start = `${y}-08-01`;
  const after = (months: number) => now >= new Date(Date.UTC(y, 7 + months, 1));
  return {
    start, label: `${y}-${String(y + 1).slice(2)}`,
    /** whether the check applies yet for a team of this age group */
    enforced: (ageGroup: string) => after(/^U(1[5-9]|20)$/.test(ageGroup) ? RANK_RULES.highSchoolGraceMonths : RANK_RULES.seasonGraceMonths),
  };
}


// ─── Lookup indexes ───────────────────────────────────────────────────────────
// Built once per loaded dataset and reused by every request. Previously each
// request scanned all teams/games (tournament pages did teams.find per game row),
// which made pages take seconds under load.
interface DataIndex {
  teamById: Map<number, Team>;
  rankingByTeam: Map<number, DataSet["rankings"][number]>;
  gameById: Map<number, Game>;
  /** completed games per team, newest first */
  gamesByTeam: Map<number, Game[]>;
  /** completed games per tournament, newest first */
  gamesByTournament: Map<string, Game[]>;
  /** every ranked team, normalized, highest score first (rank = overall rank) */
  rankedBase: RankedTeam[];
  /** teams listed in their own home state (scope.homeStates), highest score first */
  homeBase: RankedTeam[];
  /** visiting teams (no rank number), highest score first */
  visitingBase: RankedTeam[];
}
const indexCache = new WeakMap<DataSet, DataIndex>();

function getIndex(): DataIndex {
  const data = getData();
  const cached = indexCache.get(data);
  if (cached) return cached;
  const { teams, games, rankings } = data;
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const rankingByTeam = new Map(rankings.map((r) => [r.teamId, r]));
  const gameById = new Map(games.map((g) => [g.id, g]));
  const gamesByTeam = new Map<number, Game[]>();
  const gamesByTournament = new Map<string, Game[]>();
  const completed = games.filter((g) => g.status === "completed").sort((a, b) => b.date.localeCompare(a.date));
  for (const g of completed) {
    for (const id of [g.team1Id, g.team2Id]) {
      const list = gamesByTeam.get(id);
      if (list) list.push(g); else gamesByTeam.set(id, [g]);
    }
    if (g.tournamentName) {
      const list = gamesByTournament.get(g.tournamentName);
      if (list) list.push(g); else gamesByTournament.set(g.tournamentName, [g]);
    }
  }
  // visiting teams, in the last 15 months: played an in-scope event, or 2+ games against in-scope
  // teams in a season-long league (MLS NEXT, ECNL and other conferences play home and away, so
  // an Arizona or Nevada conference rival comes to California). A season-long league's own address
  // doesn't count: Development Player League is registered in California and plays nationwide.
  const since = new Date(Date.now() - TRACKED_DAYS * 864e5).toISOString().slice(0, 10);
  const seasonLong = new Set<string>();
  for (const [name, list] of gamesByTournament) {
    const dated = list.filter((g) => g.date);
    if (dated.length && (Date.parse(dated[0].date) - Date.parse(dated[dated.length - 1].date)) / 864e5 > VISITING_LEAGUE_DAYS) seasonLong.add(name);
  }
  const visitingBase: RankedTeam[] = [];
  for (const r of rankings) {
    const t = teamById.get(r.teamId);
    if (!t || !visitingCandidate(t, r.gamesPlayed)) continue;
    const recent = (gamesByTeam.get(t.id) ?? []).filter((g) => g.date >= since);
    const leagueGamesHere = recent.filter((g) => seasonLong.has(g.tournamentName) &&
      inScopeState(teamById.get(g.team1Id === t.id ? g.team2Id : g.team1Id)?.state)).length;
    if (!recent.some((g) => !seasonLong.has(g.tournamentName) && playedInScope(g.tournamentName)) && leagueGamesHere < 2) continue;
    visitingBase.push({ ...t, score: r.score, rank: 0, previousRank: null, gamesPlayed: r.gamesPlayed, wins: r.wins, losses: r.losses, draws: r.draws, visiting: t.state });
  }
  visitingBase.sort((a, b) => b.score - a.score);
  // home-state ranks: numbered within state + age group + gender, highest score first
  const evidence = evidenceWeights(completed.filter((g) => g.date));
  const homeBase = buildRankedBase(teams, rankings, teamById, evidence, isHomeListed);
  const homeRank = new Map<number, number>();
  const counter = new Map<string, number>();
  for (const t of homeBase) {
    const k = `${t.state}|${t.ageGroup}|${t.gender}`;
    const n = (counter.get(k) ?? 0) + 1;
    counter.set(k, n); homeRank.set(t.id, n);
    t.rank = n;
  }
  for (const v of visitingBase) { const r = homeRank.get(v.id); if (r) v.homeRank = r; }
  const index: DataIndex = { teamById, rankingByTeam, gameById, gamesByTeam, gamesByTournament,
    rankedBase: buildRankedBase(teams, rankings, teamById, evidence), visitingBase, homeBase };
  indexCache.set(data, index);
  return index;
}

export interface RankingsFilter {
  region?: string;
  ageGroup?: string;
  gender?: string;
  league?: string;
  /** elite league program ("ECNL", "MLS NEXT AD", …) */
  program?: string;
  search?: string;
  /** only these teams (the "Proven only" filter); ranks are renumbered among them */
  onlyIds?: Set<number>;
  limit?: number;
  offset?: number;
}

export function getLeagues(): string[] {
  const pre = readPrecomputed<RankingsPrecomputed>("rankings");
  if (pre) return pre.leagues;
  const { games } = getData();
  const leagues = new Set<string>();
  for (const g of games) {
    if (g.tournamentName) leagues.add(g.tournamentName);
  }
  return Array.from(leagues).sort();
}

// Club metadata (websites, full names)
const CLUB_META: Record<string, { fullName: string; website: string; city: string }> = {
  "Downtown Los Angeles SC": {
    fullName: "Downtown Los Angeles Soccer Club",
    website: "https://downtownlasoccerclub.com",
    city: "Los Angeles, CA",
  },
  "Las Vegas Heat Surf FC": {
    fullName: "Las Vegas Heat Surf Soccer Club",
    website: "https://lasvegasheatsurf.com",
    city: "Las Vegas, NV",
  },
  "Total Futbol Academy": {
    fullName: "Total Futbol Academy",
    website: "https://www.totalfutbolacademy.com",
    city: "Los Angeles, CA",
  },
};

export function getClubMeta(clubName: string) {
  return CLUB_META[clubName] || null;
}

// Filter out futsal and national-body entries. Club names often contain "Youth Soccer" or
// "Association" (Roseville Youth Soccer Club, Valley United Soccer Club Association): those are
// real club teams. State select (ODP) teams are already left out by markRankable.
const EXCLUDE_TEAM = /futsal|\bussf\b|\busys\b/i;

/**
 * Whether a team is listed and ranked (shared across rankings, club, socal, league, tournament):
 * a team of the site's scope (src/lib/scope.ts) that clears every ranking hurdle.
 */
export function isListedTeam(team: Team | undefined): boolean {
  return !!team && inScopeState(team.state) && meetsListingRules(team);
}
/** the listing rules without the scope: a team that would be ranked in its own state */
function meetsListingRules(team: Team): boolean {
  return team.region === "Region4" && team.ageGroup !== "U19+" && team.rankable !== false &&
    !EXCLUDE_TEAM.test(team.sourceName ?? team.name);
}
/** a home state's own ranking (scope.homeStates), as the scope's: listed teams by rating */
const isHomeListed = (team: Team | undefined) => !!team && isHomeState(team.state) && meetsListingRules(team);

/**
 * Could be a visiting team: from outside the scope, with a known club and state, 4+ rated games,
 * and no ranking hurdle failed other than being outside the West. Visiting teams are the ones
 * of these that played in an in-scope event in the last 15 months (getIndex).
 */
function visitingCandidate(team: Team, gamesPlayed: number): boolean {
  return !inScopeState(team.state) && /^[A-Z]{2}$/.test(team.state) && !!team.clubVerified && team.ageGroup !== "U19+" &&
    gamesPlayed >= RANK_RULES.minGames && (team.rankable !== false || team.notRankedReason === "outside the West") &&
    !EXCLUDE_TEAM.test(team.sourceName ?? team.name);
}

function buildRankedBase(
  teams: Team[],
  rankings: DataSet["rankings"],
  teamMap: Map<number, Team>,
  evidence: Map<number, number>,
  listed: (t: Team | undefined) => boolean = isListedTeam,
): RankedTeam[] {
  void teams;
  return rankings
    .filter((r) => listed(teamMap.get(r.teamId)))
    .map((r) => {
      const team = teamMap.get(r.teamId)!;
      return {
        ...team,
        score: r.score,
        rank: r.rank,
        previousRank: null, // no rank history stored yet
        gamesPlayed: r.gamesPlayed,
        wins: r.wins,
        losses: r.losses,
        draws: r.draws,
        margin: ratingMargin(evidence.get(r.teamId) ?? 0),
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Listed teams per state and region: the rankings page only offers places we rank. */
const coverageCache = new WeakMap<RankedTeam[], { states: Record<string, number>; regions: Record<string, number> }>();
export function getCoverage(): { states: Record<string, number>; regions: Record<string, number> } {
  const pre = readPrecomputed<RankingsPrecomputed>("rankings");
  if (pre) return pre.coverage;
  const { rankedBase } = getIndex();
  const hit = coverageCache.get(rankedBase);
  if (hit) return hit;
  const states: Record<string, number> = {}, regions: Record<string, number> = {};
  for (const t of rankedBase) {
    if (t.state) states[t.state] = (states[t.state] ?? 0) + 1;
    if (t.region) regions[t.region] = (regions[t.region] ?? 0) + 1;
  }
  const out = { states, regions };
  coverageCache.set(rankedBase, out);
  return out;
}

/** what scripts/build-precomputed.ts saves for /api/rankings (data/precomputed/rankings.json) */
export interface RankingsPrecomputed {
  base: RankedTeam[];
  /** visiting teams, highest score first */
  visiting: RankedTeam[];
  /** teams listed in their home state (scope.homeStates), highest score first, rank = home rank */
  homeStates?: RankedTeam[];
  /** other registered names, searched too */
  sourceNames: Record<number, string>;
  leagues: string[];
  coverage: { states: Record<string, number>; regions: Record<string, number> };
  /** competition → listed teams that played in it */
  leagueTeams: Record<string, number[]>;
}
export function computeRankingsPrecomputed(): RankingsPrecomputed {
  const { rankedBase, visitingBase, gamesByTournament } = getIndex();
  const { homeBase } = getIndex();
  const listed = new Set([...rankedBase, ...visitingBase, ...homeBase].map((t) => t.id));
  const coverage = getCoverage();
  const states = { ...coverage.states };
  for (const t of homeBase) states[t.state] = (states[t.state] ?? 0) + 1;
  const leagueTeams: Record<string, number[]> = {};
  for (const [name, games] of gamesByTournament) {
    const ids = new Set<number>();
    for (const g of games) for (const id of [g.team1Id, g.team2Id]) if (listed.has(id)) ids.add(id);
    if (ids.size) leagueTeams[name] = [...ids];
  }
  const sourceNames: Record<number, string> = {};
  for (const t of [...rankedBase, ...visitingBase, ...homeBase]) if (t.sourceName) sourceNames[t.id] = t.sourceName;
  // the competition filter offers only competitions listed teams played in
  return { base: rankedBase, visiting: visitingBase, homeStates: homeBase, sourceNames, leagues: getLeagues().filter((l) => leagueTeams[l]), coverage: { ...coverage, states }, leagueTeams };
}

export function getRankings(filter: RankingsFilter = {}): RankedTeam[] {
  // precomputed with the data build: a cold server answers without loading the snapshot
  const pre = readPrecomputed<RankingsPrecomputed>("rankings");
  const ix = pre ? null : getIndex();
  const sourceName = (id: number) => (pre ? pre.sourceNames[id] : ix!.teamById.get(id)?.sourceName);
  let rankedTeams: RankedTeam[] = pre ? pre.base : ix!.rankedBase;

  // a single area (Southern / Northern California): its own teams only. The whole scope: its
  // teams plus visiting teams, merged by rating.
  // a home state (Arizona…): that state's own ranking
  const homeState = isHomeState(filter.region);
  if (homeState) {
    rankedTeams = (pre ? pre.homeStates ?? [] : ix!.homeBase).filter((t) => t.state === filter.region);
  } else if (filter.region === "West") {
    // every state we rank in one list: California plus the home states, all numbered
    if (SCOPE.homeStates.length) rankedTeams = mergeByScore(rankedTeams, pre ? pre.homeStates ?? [] : ix!.homeBase);
  } else if (filter.region === "CA") {
    // California teams only: no visiting teams
  } else if (filter.region && filter.region !== "National" && filter.region !== "All" && filter.region !== "Region4") {
    rankedTeams = rankedTeams.filter((t) => t.state === filter.region);
  } else {
    const visiting = pre ? pre.visiting ?? [] : ix!.visitingBase;
    if (visiting.length) rankedTeams = mergeByScore(rankedTeams, visiting);
  }
  if (filter.ageGroup && filter.ageGroup !== "All") {
    rankedTeams = rankedTeams.filter((t) => t.ageGroup === filter.ageGroup);
  }
  if (filter.gender && filter.gender !== "Both") {
    rankedTeams = rankedTeams.filter((t) => t.gender === filter.gender);
  }
  if (filter.league && filter.league !== "All") {
    const teamIdsInLeague = new Set<number>(pre ? pre.leagueTeams[filter.league] ?? [] : []);
    if (!pre) for (const g of ix!.gamesByTournament.get(filter.league) ?? []) {
      teamIdsInLeague.add(g.team1Id);
      teamIdsInLeague.add(g.team2Id);
    }
    rankedTeams = rankedTeams.filter((t) => teamIdsInLeague.has(t.id));
  }
  if (filter.program && filter.program !== "All") {
    rankedTeams = rankedTeams.filter((t) => t.program === filter.program);
  }
  if (filter.onlyIds) {
    const ids = filter.onlyIds;
    rankedTeams = rankedTeams.filter((t) => ids.has(t.id));
  }
  if (filter.search) {
    const q = filter.search.toLowerCase();
    rankedTeams = rankedTeams.filter((t) => {
      return (
        t.name.toLowerCase().includes(q) ||
        t.club.toLowerCase().includes(q) ||
        (sourceName(t.id)?.toLowerCase().includes(q) ?? false)
      );
    });
  }

  // Re-rank after filtering (base is already sorted by score); visiting teams take no number.
  // Copy only the returned slice so the shared base is never mutated.
  const offset = filter.offset ?? 0;
  const limit = filter.limit ?? 50;
  let n = 0;
  const ranks = rankedTeams.map((t) => (t.visiting ? 0 : ++n));
  // likely places: only where the numbers are places in one age group and gender
  const single = filter.ageGroup && filter.ageGroup !== "All" && filter.gender && filter.gender !== "Both" && !filter.search;
  const ranges = single ? rankRanges(rankedTeams.filter((t) => !t.visiting)) : null;
  return rankedTeams.slice(offset, offset + limit).map((t, i) => {
    const rank = ranks[offset + i];
    return { ...t, rank, rankRange: ranges && rank ? ranges[rank - 1] : null };
  });
}

/** the likely places behind a team's rank on its page: among California's teams, or its own home state's */
export function getRankRange(team: { id: number; state: string; ageGroup: string; gender: string }): [number, number] | null {
  const pre = readPrecomputed<RankingsPrecomputed>("rankings"), same = (t: RankedTeam) => t.ageGroup === team.ageGroup && t.gender === team.gender;
  const list = isHomeState(team.state)
    ? (pre ? pre.homeStates ?? [] : getIndex().homeBase).filter((t) => t.state === team.state && same(t))
    : (pre ? pre.base : getIndex().rankedBase).filter(same);
  const i = list.findIndex((t) => t.id === team.id);
  return i < 0 ? null : rankRanges(list)[i];
}

/** visiting teams (src/lib/scope.ts): from outside the scope, played an in-scope event in the last 15 months */
let visitingIds: { from: unknown; ids: Set<number> } | null = null;
export function getVisitingIds(): Set<number> {
  const pre = readPrecomputed<RankingsPrecomputed>("rankings");
  const list = pre?.visiting ?? getIndex().visitingBase;
  if (!visitingIds || visitingIds.from !== list) visitingIds = { from: list, ids: new Set(list.map((t) => t.id)) };
  return visitingIds.ids;
}

/** a team's rank in its own home state (scope.homeStates), or null */
let homeRanks: { from: unknown; ranks: Map<number, number>; states: Map<number, string> } | null = null;
export function getHomeRank(teamId: number): number | null {
  if (!SCOPE.homeStates.length) return null;
  const pre = readPrecomputed<RankingsPrecomputed>("rankings");
  const list = pre ? pre.homeStates ?? [] : getIndex().homeBase;
  if (!homeRanks || homeRanks.from !== list) homeRanks = { from: list, ranks: new Map(list.map((t) => [t.id, t.rank])), states: new Map(list.map((t) => [t.id, t.state])) };
  return homeRanks.ranks.get(teamId) ?? null;
}

/** a team's rank in its own home state as the State Ranking column shows it, "AZ #25", or null */
export function homeRankLabel(teamId: number): string | null {
  const rank = getHomeRank(teamId);
  return rank === null ? null : `${homeRanks!.states.get(teamId)} #${rank}`;
}

/** two lists sorted by score, highest first → one */
function mergeByScore(a: RankedTeam[], b: RankedTeam[]): RankedTeam[] {
  const out: RankedTeam[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) out.push(j >= b.length || (i < a.length && a[i].score >= b[j].score) ? a[i++] : b[j++]);
  return out;
}

export function getTeamById(id: number): TeamDetail | null {
  const { teamById: teamMap, rankingByTeam, gamesByTeam } = getIndex();
  const team = teamMap.get(id);
  if (!team) return null;

  const ranking = rankingByTeam.get(id);

  const teamGames = (gamesByTeam.get(id) ?? [])
    .map((g): GameWithOpponent => {
      const isTeam1 = g.team1Id === id;
      const opponentId = isTeam1 ? g.team2Id : g.team1Id;
      const opponent = teamMap.get(opponentId)!;
      const teamScore = isTeam1 ? g.team1Score : g.team2Score;
      const opponentScore = isTeam1 ? g.team2Score : g.team1Score;
      return {
        id: g.id,
        opponentId,
        opponentName: opponent.name,
        opponentClub: opponent.club,
        teamScore,
        opponentScore,
        date: g.date,
        tournamentName: g.tournamentName,
        result: teamScore > opponentScore ? "W" : teamScore < opponentScore ? "L" : "D",
      };
    });

  return {
    ...team,
    score: ranking?.score ?? 0,
    rank: ranking?.rank ?? 0,
    previousRank: null, // no rank history stored yet
    gamesPlayed: ranking?.gamesPlayed ?? 0,
    wins: ranking?.wins ?? 0,
    losses: ranking?.losses ?? 0,
    draws: ranking?.draws ?? 0,
    games: teamGames,
  };
}

export function getMatchById(id: number): MatchDetail | null {
  const { teamById: teamMap, rankingByTeam: rankingMap, gameById, gamesByTeam } = getIndex();
  const game = gameById.get(id);
  if (!game) return null;

  const team1 = teamMap.get(game.team1Id)!;
  const team2 = teamMap.get(game.team2Id)!;

  const getForm = (teamId: number): GameWithOpponent[] =>
    (gamesByTeam.get(teamId) ?? [])
      .slice(0, 5)
      .map((g) => {
        const isTeam1 = g.team1Id === teamId;
        const opponentId = isTeam1 ? g.team2Id : g.team1Id;
        const opponent = teamMap.get(opponentId)!;
        const ts = isTeam1 ? g.team1Score : g.team2Score;
        const os = isTeam1 ? g.team2Score : g.team1Score;
        return {
          id: g.id,
          opponentId,
          opponentName: opponent.name,
          opponentClub: opponent.club,
          teamScore: ts,
          opponentScore: os,
          date: g.date,
          tournamentName: g.tournamentName,
          result: (ts > os ? "W" : ts < os ? "L" : "D") as "W" | "L" | "D",
        };
      });

  const h2hGames = (gamesByTeam.get(game.team1Id) ?? []).filter(
    (g) => g.team1Id === game.team2Id || g.team2Id === game.team2Id
  );

  return {
    id: game.id,
    team1,
    team2,
    team1Score: game.team1Score,
    team2Score: game.team2Score,
    date: game.date,
    tournamentName: game.tournamentName,
    team1Ranking: rankingMap.get(game.team1Id) ?? null,
    team2Ranking: rankingMap.get(game.team2Id) ?? null,
    team1Form: getForm(game.team1Id),
    team2Form: getForm(game.team2Id),
    h2hGames,
  };
}

export function getRecentGames(limit = 10): Game[] {
  const { games } = getData();
  return games
    .filter((g) => g.status === "completed")
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export function getTeamName(id: number): string {
  return getIndex().teamById.get(id)?.name ?? "Unknown";
}

export function getRecentTournaments(limit = 6): Array<{
  name: string;
  gameCount: number;
  teamCount: number;
  latestDate: string;
}> {
  const { games } = getData();
  const tournaments = new Map<string, { games: number; teams: Set<number>; latestDate: string }>();

  for (const g of games) {
    if (!g.tournamentName || g.status !== "completed") continue;
    const t = tournaments.get(g.tournamentName) || { games: 0, teams: new Set(), latestDate: "" };
    t.games++;
    t.teams.add(g.team1Id);
    t.teams.add(g.team2Id);
    if (g.date > t.latestDate) t.latestDate = g.date;
    tournaments.set(g.tournamentName, t);
  }

  return Array.from(tournaments.entries())
    .map(([name, data]) => ({
      name,
      gameCount: data.games,
      teamCount: data.teams.size,
      latestDate: data.latestDate,
    }))
    .sort((a, b) => b.latestDate.localeCompare(a.latestDate))
    .slice(0, limit);
}

export function getTournamentGames(name: string): Game[] {
  return getIndex().gamesByTournament.get(name) ?? [];
}

/** the day the data was built, in California: an evening build was dated the next day in UTC */
export function getLastUpdated(): string {
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  try {
    const stamp = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "precomputed", "_stamp.json"), "utf8")) as { builtAt?: string };
    if (stamp.builtAt) return day(new Date(stamp.builtAt));
  } catch { /* fall back to snapshot mtime */ }
  try { return day(fs.statSync(SNAPSHOT_FILE).mtime); } catch { return day(new Date()); }
}

/**
 * Home page numbers for the site's scope (src/lib/scope.ts): teams listed on /rankings, completed
 * games involving one of its teams, and its teams that played in the last 15 months.
 */
const statsCache = new WeakMap<object, { rankedTeams: number; scopeGames: number; activeScopeTeams: number }>();
export function getStats() {
  const data = getData();
  let st = statsCache.get(data);
  if (!st) {
    const west = new Set(data.teams.filter((t) => inScopeState(t.state)).map((t) => t.id));
    const since = new Date(Date.now() - 455 * 864e5).toISOString().slice(0, 10);
    const active = new Set<number>();
    let scopeGames = 0;
    for (const g of data.games) {
      if (g.status !== "completed") continue;
      const a = west.has(g.team1Id), b = west.has(g.team2Id);
      if (!a && !b) continue;
      scopeGames++;
      if (g.date && g.date >= since) { if (a) active.add(g.team1Id); if (b) active.add(g.team2Id); }
    }
    st = { rankedTeams: getIndex().rankedBase.length, scopeGames, activeScopeTeams: active.size };
    statsCache.set(data, st);
  }
  return { ...st, lastUpdated: getLastUpdated() };
}

/**
 * Proven rankings (replaced the composite Power Rankings, 2026-11-19). A rating is only as firm as the
 * games that tie a team to other leagues (games inside a league only order its teams), so a team is
 * "proven" once it has PROVEN_MIN_CROSS games in the last 15 months against teams whose own league is
 * different. Proven teams are ranked by rating, per age group and gender, with:
 *   - the rating's likely range (data/league-ranges.json: 10th–90th percentile over bootstrap re-runs),
 *   - its record against other leagues and against the age group's top 25.
 */
export const PROVEN_MIN_CROSS = 8;
/** league play only (no cups, showcases, playoffs), one name per league across its seasons and conferences */
const LEAGUE_FAMILIES: Array<[RegExp, string]> = [
  [/\bmls next\b.*\b(homegrown|flex)\b/i, "MLS NEXT HD"], [/\bmls next\b.*\bacademy\b/i, "MLS NEXT AD"], [/\bmls next\b/i, "MLS NEXT"],
  [/\becnl[- ]?rl\b|\becnl regional\b/i, "ECNL RL"], [/\bpre[- ]?ecnl\b/i, "Pre-ECNL"], [/\becnl\b/i, "ECNL"],
  [/elite academy league ea2\b|\bea2\b/i, "EA2"], [/elite academy league\b/i, "EA"], [/^n1\b|\bn1 i\b/i, "N1"],
  [/girls academy aspire|\baspire league\b/i, "GA Aspire"], [/girls academy/i, "GA"], [/^usl academy/i, "USL Academy"],
  [/development player league/i, "DPL"],
];
const NOT_LEAGUE = /\b(cup|showcase|classic|invitational|tournament|festival|playoffs?|finals?|challenge|championships?|shootout|friendl(y|ies))\b/i;
export function leagueFamily(name: string): string | null {
  if (!name || NOT_LEAGUE.test(name)) return null;
  const fam = LEAGUE_FAMILIES.find(([re]) => re.test(name))?.[1];
  if (fam) return fam;
  if (!/\b(league|npl|conference|division)\b/i.test(name)) return null;
  // other leagues: one name across seasons ("SOCAL Fall League 2026 - 2027" = "SOCAL Spring League 2026")
  return leagueName(name).replace(/\b(fall|spring|winter|summer)\b/gi, "").replace(/[\s-]+$/, "").replace(/\s+/g, " ").trim() || null;
}
export interface ProvenTeam extends RankedTeam {
  provenRank: number;
  range: [number, number] | null;
  league: string | null;
  cross: { w: number; d: number; l: number };
  top25: { w: number; d: number; l: number };
}
const provenCache = new WeakMap<object, Map<string, { teams: ProvenTeam[]; untested: RankedTeam[] }>>();
export function getProvenRankings(ageGroup: string, gender: string, ranges?: Record<string, [number, number]>): { teams: ProvenTeam[]; untested: RankedTeam[] } {
  const index = getIndex();
  const byKey = provenCache.get(index) ?? provenCache.set(index, new Map()).get(index)!;
  const cacheKey = `${ageGroup}|${gender}|${ranges ? Object.keys(ranges).length : 0}`;
  const hit = byKey.get(cacheKey);
  if (hit) return hit;
  const { rankedBase, gamesByTeam } = index;
  const since = new Date(Date.now() - TRACKED_DAYS * 864e5).toISOString().slice(0, 10);
  const pool = rankedBase.filter((t) => t.ageGroup === ageGroup && t.gender === gender).sort((a, b) => b.score - a.score);
  const top25 = new Set(pool.slice(0, 25).map((t) => t.id));
  // each team's own league: the league it played most in the window
  const ownCache = new Map<number, string | null>();
  const own = (id: number) => {
    if (ownCache.has(id)) return ownCache.get(id)!;
    const n = new Map<string, number>();
    for (const g of gamesByTeam.get(id) ?? []) {
      if (g.date < since) continue;
      const l = leagueFamily(g.tournamentName ?? "");
      if (l) n.set(l, (n.get(l) ?? 0) + 1);
    }
    const best = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    ownCache.set(id, best);
    return best;
  };
  const teams: ProvenTeam[] = [], untested: RankedTeam[] = [];
  for (const t of pool) {
    const mine = own(t.id);
    const cross = { w: 0, d: 0, l: 0 }, vsTop = { w: 0, d: 0, l: 0 };
    for (const g of gamesByTeam.get(t.id) ?? []) {
      if (g.date < since || g.status !== "completed") continue;
      const me1 = g.team1Id === t.id, opp = me1 ? g.team2Id : g.team1Id;
      const [a, b] = me1 ? [g.team1Score, g.team2Score] : [g.team2Score, g.team1Score];
      const k = a > b ? "w" : a < b ? "l" : "d";
      const theirs = own(opp);
      if (mine && theirs && theirs !== mine) cross[k]++;
      if (top25.has(opp) && opp !== t.id) vsTop[k]++;
    }
    if (cross.w + cross.d + cross.l < PROVEN_MIN_CROSS) { untested.push(t); continue; }
    teams.push({ ...t, provenRank: teams.length + 1, range: ranges?.[t.id] ?? null, league: mine, cross, top25: vsTop });
  }
  const out = { teams, untested };
  byKey.set(cacheKey, out);
  return out;
}

export interface ClubDetail {
  name: string;
  state: string;
  region: string;
  teams: RankedTeam[];
  avgScore: number;
  bestTeam: RankedTeam | null;
  totalWins: number;
  totalLosses: number;
  totalDraws: number;
  totalGames: number;
  ageGroups: string[];
  clubRank: number;
}

export function getClubByName(clubName: string): ClubDetail | null {
  // All ranked teams (this used to stop at the top 10,000, so clubs whose teams
  // ranked lower returned 404).
  const allRanked = getIndex().rankedBase;

  const clubTeams = allRanked.filter(
    (t) => t.club.toLowerCase() === clubName.toLowerCase()
  );

  if (clubTeams.length === 0) return null;

  const scores = clubTeams.map((t) => t.score);
  const avgScore =
    scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
      : 0;

  const bestTeam = clubTeams.reduce(
    (best, t) => (t.score > (best?.score ?? -Infinity) ? t : best),
    null as RankedTeam | null
  );

  const ageGroups = [...new Set(clubTeams.map((t) => t.ageGroup))].sort();

  const totalWins = clubTeams.reduce((s, t) => s + t.wins, 0);
  const totalLosses = clubTeams.reduce((s, t) => s + t.losses, 0);
  const totalDraws = clubTeams.reduce((s, t) => s + t.draws, 0);
  const totalGames = clubTeams.reduce((s, t) => s + t.gamesPlayed, 0);

  // Club rank: rank among all clubs by average score
  const allClubs = new Map<string, number[]>();
  for (const t of allRanked) {
    const existing = allClubs.get(t.club) ?? [];
    existing.push(t.score);
    allClubs.set(t.club, existing);
  }
  const clubAvgs = Array.from(allClubs.entries())
    .map(([name, scores]) => ({
      name,
      avg: scores.reduce((a, b) => a + b, 0) / scores.length,
    }))
    .sort((a, b) => b.avg - a.avg);
  const clubRank = clubAvgs.findIndex(
    (c) => c.name.toLowerCase() === clubName.toLowerCase()
  ) + 1;

  return {
    name: clubTeams[0].club,
    state: clubTeams[0].state,
    region: clubTeams[0].region,
    teams: clubTeams.sort((a, b) => b.score - a.score),
    avgScore,
    bestTeam,
    totalWins,
    totalLosses,
    totalDraws,
    totalGames,
    ageGroups,
    clubRank,
  };
}

export function getAllClubs(): Array<{
  name: string;
  state: string;
  teamCount: number;
  avgScore: number;
  rank: number;
}> {
  const allRanked = getIndex().rankedBase;

  const clubs = new Map<
    string,
    { name: string; state: string; scores: number[] }
  >();
  for (const t of allRanked) {
    const existing = clubs.get(t.club);
    if (existing) {
      existing.scores.push(t.score);
    } else {
      clubs.set(t.club, { name: t.club, state: t.state, scores: [t.score] });
    }
  }

  return Array.from(clubs.values())
    .map((c) => ({
      name: c.name,
      state: c.state,
      teamCount: c.scores.length,
      avgScore:
        Math.round(
          (c.scores.reduce((a, b) => a + b, 0) / c.scores.length) * 100
        ) / 100,
      rank: 0,
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .map((c, i) => ({ ...c, rank: i + 1 }));
}

/**
 * How the leagues compare in one age group and gender: each program's listed teams,
 * their average and top rating, and how many games connect it to other programs in the
 * last 15 months. The gaps between leagues come only from those games, so a program
 * with few of them (under 50) is flagged as less certain.
 */
export interface LeagueStrengthRow {
  program: string; teams: number; avgScore: number; topScore: number;
  crossGames: number; links: Array<{ program: string; games: number }>; lessCertain: boolean;
}
export function getLeagueStrength(ageGroup: string, gender: string): LeagueStrengthRow[] {
  const pre = readPrecomputed<Record<string, LeagueStrengthRow[]>>("strength");
  if (pre) return pre[`${ageGroup}|${gender}`] ?? [];
  const { teams, games } = getData();
  const { rankedBase } = getIndex();
  const listed = rankedBase.filter((t) => t.ageGroup === ageGroup && t.gender === gender && t.program);
  const progOf = new Map<number, string>();
  for (const t of teams) if (t.program && t.ageGroup === ageGroup && t.gender === gender && t.region === "Region4") progOf.set(t.id, t.program);
  const since = new Date(Date.now() - TRACKED_DAYS * 864e5).toISOString().slice(0, 10);
  const link = new Map<string, Map<string, number>>();
  for (const g of games) {
    if (!g.date || g.date < since) continue;
    const a = progOf.get(g.team1Id), b = progOf.get(g.team2Id);
    if (!a || !b || a === b) continue;
    for (const [x, y] of [[a, b], [b, a]]) {
      const m = link.get(x) ?? new Map<string, number>();
      m.set(y, (m.get(y) ?? 0) + 1); link.set(x, m);
    }
  }
  const rows: LeagueStrengthRow[] = [];
  for (const p of PROGRAMS) {
    const ts = listed.filter((t) => t.program === p);
    if (!ts.length) continue;
    const links = [...(link.get(p) ?? new Map<string, number>())].map(([program, n]) => ({ program, games: n })).sort((a, b) => b.games - a.games);
    const crossGames = links.reduce((s, l) => s + l.games, 0);
    rows.push({ program: p, teams: ts.length, avgScore: ts.reduce((s, t) => s + t.score, 0) / ts.length,
      topScore: Math.max(...ts.map((t) => t.score)), crossGames, links, lessCertain: crossGames < 50 });
  }
  return rows.sort((a, b) => b.avgScore - a.avgScore);
}
