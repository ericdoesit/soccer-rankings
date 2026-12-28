import { calculateRankings, leagueName, type GameInput, type MasseyConfig, type RankingResult } from "./massey";

/**
 * Closed leagues: a league division that hardly plays outsiders has a good order inside, but its level against
 * everyone else rests on one or two games, or none. With fewer than FEW_OUTSIDE games against outsiders, it starts at
 * its league's usual level (the league's other age groups), adjusted for how strong this division's clubs are, and the
 * few outside games move the whole division only part of the way. From FEW_OUTSIDE games on, results alone decide.
 * The order inside the division always comes from its own games.
 *
 * Tests (2026-12-28): scripts/closed-league-strict.py (simulated closed leagues, nothing from the future) and
 * scripts/backtest-closed-leagues.ts + grade-closed-leagues.py (this formula, week by week). Under 3 outside games the
 * miss fell in both seasons (5.89 -> 4.45 goals on 107 games, 3.72 -> 3.05 on 31; the second is too few to be sure).
 * A limit of 13 did better in 2025-26 but made divisions with 3-12 outside games slightly worse in fall 2026.
 */
export const PULL = 1, FEW_OUTSIDE = 3;
const MAX_TEAMS = 60, MIN_TEAMS = 4, CONNECTED = 13, DAY = 864e5;

export interface LeagueTeam { id: number; club?: string | null; clubVerified?: boolean; gender: string; ageGroup: string; state?: string | null }

export interface ClosedLeague { league: string; teams: number[]; outside: number; level: number; clubTeams: number }

export interface ClosedOptions {
  /** games against outsiders from which a division counts as connected */
  limit?: number;
  /** for tests: a finer division than the competition (a league's flight) */
  divisionOf?: (g: GameInput) => string | undefined;
}

const isCA = (t?: LeagueTeam) => t?.state === "CAS" || t?.state === "CAN";

/** divisions of California leagues with where their clubs' other teams would place them */
export function closedLeagues(allGames: GameInput[], teams: Map<number, LeagueTeam>, first: RankingResult[], { limit = FEW_OUTSIDE, divisionOf }: ClosedOptions = {}): ClosedLeague[] {
  // the games that count toward the ratings, from the last two seasons or so
  const latest = allGames.reduce((m, g) => (g.date > m ? g.date : m), ""), from = latest ? new Date(Date.parse(latest.slice(0, 10)) - 800 * DAY).toISOString().slice(0, 10) : "";
  const games = allGames.filter((g) => g.status === "completed" && g.date >= from);
  const nameOf = (g: GameInput) => (g.tournamentName && league.has(g.tournamentName) ? (divisionOf?.(g) ?? g.tournamentName) : undefined);
  const dates = new Map<string, Set<string>>();
  for (const g of games) if (g.tournamentName && g.date) (dates.get(g.tournamentName) ?? dates.set(g.tournamentName, new Set()).get(g.tournamentName)!).add(g.date.slice(0, 10));
  // a league: games on 6+ days over 4+ weeks (tournaments mix teams from everywhere)
  const league = new Set([...dates].filter(([, d]) => { const s = [...d].sort(); return s.length >= 6 && Date.parse(s[s.length - 1]) - Date.parse(s[0]) >= 28 * DAY; }).map(([k]) => k));
  // each team belongs to the league it played most recently (its latest league game)
  const lastLeague = new Map<number, [string, string]>();
  for (const g of games) { const k = nameOf(g); if (k) for (const id of [g.team1Id, g.team2Id]) { const c = lastLeague.get(id); if (!c || g.date > c[0]) lastLeague.set(id, [g.date, k]); } }
  const parent = new Map<number, number>();
  const find = (x: number): number => { let r = x; while ((parent.get(r) ?? r) !== r) r = parent.get(r)!; for (let y = x; y !== r;) { const n = parent.get(y) ?? y; parent.set(y, r); y = n; } return r; };
  for (const g of games) { const k = nameOf(g); if (k && lastLeague.get(g.team1Id)?.[1] === k && lastLeague.get(g.team2Id)?.[1] === k) parent.set(find(g.team1Id), find(g.team2Id)); }
  const groups = new Map<number, number[]>();
  for (const id of lastLeague.keys()) { const r = find(id); (groups.get(r) ?? groups.set(r, []).get(r)!).push(id); }
  const outside = new Map<number, number>();
  for (const g of games) { const a = lastLeague.has(g.team1Id) ? find(g.team1Id) : -1, b = lastLeague.has(g.team2Id) ? find(g.team2Id) : -1; if (a !== b) for (const r of [a, b]) if (r >= 0) outside.set(r, (outside.get(r) ?? 0) + 1); }

  const score = new Map(first.map((r) => [r.teamId, r.score])), played = new Map(first.map((r) => [r.teamId, r.gamesPlayed]));
  const group = (t: LeagueTeam) => `${t.gender}|${t.ageGroup}`;
  const small = (id: number) => lastLeague.has(id) && (groups.get(find(id))?.length ?? 0) <= MAX_TEAMS && (outside.get(find(id)) ?? 0) < CONNECTED;
  const sums = new Map<string, [number, number]>();
  const solid: LeagueTeam[] = [];
  for (const [id, s] of score) {
    const t = teams.get(id);
    if (!t || !isCA(t) || (played.get(id) ?? 0) < 8 || small(id)) continue;
    solid.push(t);
    const v = sums.get(group(t)) ?? [0, 0]; v[0] += s; v[1]++; sums.set(group(t), v);
  }
  const average = (k: string) => { const v = sums.get(k); return v && v[1] >= 20 ? v[0] / v[1] : null; };
  const siblings = new Map<string, Array<[number, number]>>();
  for (const t of solid) { const m = average(group(t)); if (m === null || !t.club || !t.clubVerified) continue; const k = `${t.club}|${t.gender}`; (siblings.get(k) ?? siblings.set(k, []).get(k)!).push([t.id, score.get(t.id)! - m]); }

  // every division's place against its age-group average: what its clubs' other teams suggest, and its rating so far
  type Place = { ids: number[]; outside: number; league: string; key: string; age: string; base: number; club: number; clubTeams: number; actual: number };
  const places: Place[] = [];
  for (const [root, ids] of groups) {
    if (ids.length < MIN_TEAMS || ids.filter((i) => isCA(teams.get(i))).length < 0.8 * ids.length) continue;
    let base = 0, n = 0, club = 0, k = 0, actual = 0;
    const ages = new Map<string, number>(), own = new Set(ids);
    for (const i of ids) {
      const t = teams.get(i); const m = t ? average(group(t)) : null;
      if (!t || m === null || !score.has(i)) continue;
      base += m; actual += score.get(i)! - m; n++;
      ages.set(group(t), (ages.get(group(t)) ?? 0) + 1);
      // the club's OTHER teams: never this division's own
      const s = t.club ? (siblings.get(`${t.club}|${t.gender}`) ?? []).filter(([x]) => !own.has(x)) : [];
      if (s.length >= 2) { club += s.reduce((x, y) => x + y[1], 0) / s.length; k++; }
    }
    if (n < MIN_TEAMS) continue;
    const league = lastLeague.get(ids[0])![1], age = [...ages].sort((x, y) => y[1] - x[1])[0][0];
    places.push({ ids, outside: outside.get(root) ?? 0, league, key: `${leagueName(league)}|${age.split("|")[0]}`, age, base: base / n, club: k ? club / (k + 1) : 0, clubTeams: k, actual: actual / n });
  }
  const out: ClosedLeague[] = [];
  for (const p of places) {
    if (p.ids.length > MAX_TEAMS || p.outside >= limit) continue;
    // the league's usual level comes from its well-connected divisions in other age groups. A top league's teams are
    // their clubs' best, so club strength only says how this division compares with the league's usual one.
    const others = places.filter((q) => q.key === p.key && q.age !== p.age && q.outside >= CONNECTED);
    const ages = new Set(others.map((q) => q.age)).size;
    const usual = ages ? (ages / (ages + 1)) * (others.reduce((x, q) => x + q.actual - q.club, 0) / others.length) : 0;
    out.push({ league: p.league, teams: p.ids, outside: p.outside, level: p.base + p.club + usual, clubTeams: p.clubTeams });
  }
  return out;
}

/** The site's ratings: results first, then closed leagues placed by club strength and outside games. */
export function rateTeams(games: GameInput[], teamList: LeagueTeam[], config: Partial<MasseyConfig> = {}, pull = PULL, options: ClosedOptions = {}): RankingResult[] {
  const teams = new Map(teamList.map((t) => [t.id, t]));
  const cfg: Partial<MasseyConfig> = {
    minGames: 1,
    // ties stay within an age group and gender (see leagueTie in massey.ts)
    leagueOf: (id, t) => { const l = leagueName(t), x = teams.get(id); return l && x ? `${l}|${x.gender}|${x.ageGroup}` : null; },
    ...config,
  };
  const first = calculateRankings(games, cfg);
  if (!pull) return first;
  const closed = closedLeagues(games, teams, first, options);
  return closed.length ? calculateRankings(games, { ...cfg, levels: closed.map((c) => ({ teams: c.teams, level: c.level, weight: pull })) }) : first;
}
