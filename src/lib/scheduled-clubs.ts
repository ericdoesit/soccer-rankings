import { AGE_ORDER } from "@/lib/explore";
import { getEventData } from "@/lib/event-data";
import { scheduledGroupPredictions, scheduledResult, type ScheduledDivision, type ScheduledEventView, type ScheduledGame } from "@/lib/scheduled-games";
import type { PredGroup, PredTeam } from "@/lib/events";

/** An event that has a schedule, seen from the club down: the "By club" view before and during the event. */
export interface PlanTeam {
  key: string; id: number | null; name: string; gender: "Boys" | "Girls"; ageGroup: string; level: string; bracket: string;
  division: ScheduledDivision; label: string; games: ScheduledGame[]; stateRank: string | null;
}
export interface PlanClub { key: string; name: string; state: string | null; california: boolean; slug: string | null; teams: PlanTeam[] }

const ageIndex = (a: string) => { const i = AGE_ORDER.indexOf(a); return i < 0 ? 99 : i; };
const cache = new WeakMap<ScheduledGame[], { clubs: PlanClub[]; unmatched: PlanClub[] }>();

export function getScheduledClubs(v: ScheduledEventView): { clubs: PlanClub[]; unmatched: PlanClub[] } {
  const hit = cache.get(v.games);
  if (hit) return hit;
  const { team: teamOf } = getEventData();
  const by = new Map<string, { teams: PlanTeam[]; verified: boolean; state: string; slug: string | null }>();
  for (const g of v.groups) for (const d of g.divisions) for (const tm of d.teams) {
    const i = tm.teamId !== null ? teamOf(tm.teamId) : undefined;
    // an entry without a team of its own still belongs to the club in its name
    const own = i ? null : tm.club;
    const name = i?.club?.trim() || own || tm.name;
    const c = by.get(name) ?? { teams: [], verified: false, state: "", slug: null };
    c.verified ||= Boolean(i?.clubVerified || own);
    c.state ||= i?.state ?? (own ? "CAS" : "");
    c.slug ??= i?.slug ?? (own ? tm.clubSlug : null);
    c.teams.push({ key: `${d.label}|${tm.key}`, id: tm.teamId, name: tm.name, gender: g.gender, ageGroup: g.ageGroup, level: d.level || d.label, bracket: d.level, division: d, label: d.label,
      games: d.games.filter((x) => (tm.teamId !== null ? x.homeTeamId === tm.teamId || x.awayTeamId === tm.teamId : x.home === tm.name || x.away === tm.name)),
      stateRank: i?.rankLabel ?? null });
    by.set(name, c);
  }
  const clubs: PlanClub[] = [], unmatched: PlanClub[] = [];
  for (const [name, c] of by) {
    const california = c.state === "CAS" || c.state === "CAN";
    const state = california ? "CA" : /^[A-Z]{2}$/.test(c.state) ? c.state : null;
    c.teams.sort((a, b) => a.gender.localeCompare(b.gender) || ageIndex(a.ageGroup) - ageIndex(b.ageGroup) || a.name.localeCompare(b.name));
    if (!c.verified && c.teams.length === 1) unmatched.push({ key: `team-${c.teams[0].key}`, name: c.teams[0].name, state, california, slug: null, teams: c.teams });
    else clubs.push({ key: name, name, state, california, slug: c.verified ? c.slug : null, teams: c.teams });
  }
  const byName = (a: PlanClub, b: PlanClub) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const out = { clubs: clubs.sort(byName), unmatched: unmatched.sort(byName) };
  cache.set(v.games, out);
  return out;
}

export interface PlanGame { id: number; date: string; time: string; field: string; opponent: PredTeam | null; opponentName: string; win: number; draw: number; loss: number; score: { us: number; them: number } | null }
/** one team's games with its chances, and its chance to win its group */
export function planFor(team: PlanTeam): { group: PredGroup | null; me: PredTeam | null; games: PlanGame[] } {
  const groups = scheduledGroupPredictions(team.division);
  const mine = (p: PredTeam) => (team.id !== null ? p.teamId === team.id : p.teamId === null && p.team === team.name);
  const group = groups.find((g) => g.teams.some(mine)) ?? null;
  const games = team.games.map((g): PlanGame => {
    const m = groups.flatMap((x) => x.matches).find((x) => x.schedule?.match === String(g.id)) ?? null;
    const home = team.id !== null ? g.homeTeamId === team.id : g.home === team.name;
    const r = scheduledResult(g);
    return { id: g.id, date: g.date, time: g.time, field: g.location, opponent: m ? (home ? m.b : m.a) : null, opponentName: home ? g.away : g.home,
      win: m ? (home ? m.win : m.loss) : 0, draw: m?.draw ?? 0, loss: m ? (home ? m.loss : m.win) : 0,
      score: r && (home ? { us: r.home, them: r.away } : { us: r.away, them: r.home }) };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return { group, me: group?.teams.find(mine) ?? null, games };
}
