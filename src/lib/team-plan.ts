/**
 * "Find your team" on the Predictions page: club → team → its next games with chances, its last results, and the
 * chance against any opponent of about the same age (for teams whose schedule we don't have).
 */
import { getRankings, getTeamById, homeRankLabel, type GameWithOpponent, type RankedTeam } from "./data";
import { stateRankLabel } from "./explore";
import { getUpcomingEvents, hasEventPage } from "./events";
import { prettyEventName } from "./event-name";
import { readPrecomputed } from "./precomputed";
import { pairChances } from "./scheduled-games";
import { getUpcomingGames } from "./upcoming-games";
import { clockTime } from "./clock-time";

export interface FinderEntry { name: string; teams: number; area: "S" | "N" | null; /** a team entered without a club name goes straight to the team */ team?: number }
export interface FinderTeam { id: number; name: string; gender: string; ageGroup: string; rank: string | null }
export interface PlanMatch {
  id: number; date: string; time: string; field: string; opponent: string; opponentId: number | null;
  win: number; draw: number; loss: number; known: boolean; event: { name: string; id: number | null } | null;
}
export interface PastMatch { id: number; date: string; opponent: string; us: number; them: number; event: string }
export interface TeamPlan extends FinderTeam { club: string; league: PlanMatch[]; tournaments: PlanMatch[]; last: PastMatch[] }
export interface Versus extends FinderTeam { win: number; draw: number; loss: number }

/** data/precomputed/finder.json: what a first visit would otherwise need the whole snapshot for */
export interface FinderFile { ranks: Record<string, string>; /** the last five games of every listed California team */ last: Record<string, PastMatch[]> }
const LAST = 5;
const lastOf = (games: GameWithOpponent[]): PastMatch[] =>
  games.slice(0, LAST).map((g) => ({ id: g.id, date: g.date, opponent: g.opponentName, us: g.teamScore, them: g.opponentScore, event: prettyEventName(g.tournamentName) }));
export function computeFinder(): FinderFile {
  const out: FinderFile = { ranks: {}, last: {} };
  for (const t of listed()) {
    const label = stateRankLabel(t.id);
    if (label) out.ranks[t.id] = label;
    if (isCa(t)) out.last[t.id] = lastOf(getTeamById(t.id)?.games ?? []);
  }
  return out;
}
const rankLabel = (id: number) => { const f = readPrecomputed<FinderFile>("finder"); return f ? f.ranks[id] ?? homeRankLabel(id) : stateRankLabel(id); };

const listed = () => getRankings({ limit: Number.MAX_SAFE_INTEGER });
const ageOf = (a: string) => Number(/^U(\d+)/.exec(a)?.[1] ?? 0);
const brief = (t: RankedTeam): FinderTeam => ({ id: t.id, name: t.name, gender: t.gender, ageGroup: t.ageGroup, rank: rankLabel(t.id) });
const isCa = (t: RankedTeam) => !t.visiting && (t.state === "CAS" || t.state === "CAN");

/** every California club with a ranked team, by name */
export function getFinderClubs(): FinderEntry[] {
  const by = new Map<string, { list: RankedTeam[]; verified: boolean }>();
  for (const t of listed()) {
    if (!isCa(t)) continue;
    const c = by.get(t.club) ?? { list: [], verified: false };
    c.list.push(t); c.verified ||= Boolean(t.clubVerified);
    by.set(t.club, c);
  }
  const area = (t: RankedTeam) => (t.state === "CAN" ? "N" : "S");
  return [...by].flatMap(([name, c]): FinderEntry[] => (name && (c.verified || c.list.length > 1)
    ? [{ name, teams: c.list.length, area: area(c.list[0]) }]
    : c.list.map((t) => ({ name: t.name, teams: 1, area: area(t), team: t.id })))).sort((a, b) => a.name.localeCompare(b.name));
}

export function getFinderTeams(club: string): FinderTeam[] {
  return listed().filter((t) => isCa(t) && t.club === club).map(brief)
    .sort((a, b) => a.gender.localeCompare(b.gender) || ageOf(a.ageGroup) - ageOf(b.ageGroup) || a.name.localeCompare(b.name));
}

// league games carry no kickoff time here: the collected ones are often a placeholder (many at 3 or 6 AM Pacific)

export function getTeamPlan(id: number): TeamPlan | null {
  // a listed California team comes from the small files, any other team from the snapshot
  const last = readPrecomputed<FinderFile>("finder")?.last[id];
  const full = last ? null : getTeamById(id);
  const team = full ?? (last ? listed().find((t) => t.id === id) : undefined);
  if (!team) return null;
  const events = getUpcomingEvents().events;
  const games = getUpcomingGames([id], 40).map((p): PlanMatch => {
    const home = p.homeTeamId === id;
    const ev = p.event ? events.find((e) => hasEventPage(e) && (e.name === p.event || e.name.startsWith(`${p.event} -`) || e.name.toLowerCase().startsWith(`${p.event!.toLowerCase()} -`))) : undefined;
    return { id: p.matchId, date: p.date, time: clockTime(p.time ?? ""), field: p.location && p.location !== "TBD" ? p.location : "",
      opponent: home ? p.away : p.home, opponentId: (home ? p.awayTeamId : p.homeTeamId) ?? null,
      win: home ? p.win : p.loss, draw: p.draw, loss: home ? p.loss : p.win, known: !p.noData,
      event: p.event ? { name: prettyEventName(p.event), id: ev?.id ?? null } : null };
  });
  return { id, name: team.name, gender: team.gender, ageGroup: team.ageGroup, rank: rankLabel(id), club: team.club,
    league: games.filter((g) => !g.event), tournaments: games.filter((g) => g.event),
    last: last ?? lastOf(full?.games ?? []) };
}

const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
/** opponents matching the search: same gender and within a year (U17 to U19 play each other), own age group first */
export function findOpponents(id: number, search: string, limit = 8): Versus[] {
  const all = listed(), me = all.find((t) => t.id === id) ?? getTeamById(id), q = words(search);
  if (!me || !q.length) return [];
  const age = ageOf(me.ageGroup);
  const near = (a: number) => Math.abs(a - age) <= 1 || (a >= 17 && age >= 17);
  const out: Versus[] = [];
  const pool = all.filter((t) => t.id !== id && t.gender === me.gender && near(ageOf(t.ageGroup)))
    .filter((t) => { const s = words(`${t.club} ${t.name}`).join(" "); return q.every((w) => s.includes(w)); })
    .sort((a, b) => Math.abs(ageOf(a.ageGroup) - age) - Math.abs(ageOf(b.ageGroup) - age) || a.name.localeCompare(b.name));
  for (const t of pool) {
    const c = pairChances(id, t.id);
    if (c) out.push({ ...brief(t), win: c.win, draw: c.draw, loss: c.loss });
    if (out.length >= limit) break;
  }
  return out;
}
