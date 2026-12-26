import { getDataSet } from "@/lib/data";
import { AGE_ORDER, clubSlugFor } from "@/lib/explore";
import type { Side, TournamentView } from "@/lib/tournament-view";

/**
 * A tournament seen from the club down: which clubs came, and each club's teams with their games.
 * Built from the same view as the division tables, so records and places always agree with them.
 */
export interface ClubGame { id: number; date: string; opponent: number; side: Side | null; us: number; them: number }
export interface ClubTeam {
  id: number; name: string; gender: string; ageGroup: string; side: Side | null;
  w: number; d: number; l: number; stateRank: string | null;
  /** the groups it played in, with its place and the link target of the table */
  groups: Array<{ label: string; place: number; of: number; ageKey: string; anchor: string }>;
  games: ClubGame[];
}
export interface EventClub { key: string; name: string; state: string | null; california: boolean; slug: string | null; teams: ClubTeam[] }
export interface EventClubs {
  clubs: EventClub[];
  /** teams entered without a club name we could match ("Team-16"), one entry per team */
  unmatched: EventClub[];
}

/** a large event opens on the club list; a small one is easy enough to read by division */
export const CLUB_FIRST_TEAMS = 150;

export const divisionAnchor = (key: string) => `d-${key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
const isCalifornia = (s: string) => s === "CAS" || s === "CAN";
const stateTag = (s: string) => (isCalifornia(s) ? "CA" : /^[A-Z]{2}$/.test(s) ? s : null);
const ageIndex = (a: string) => { const i = AGE_ORDER.indexOf(a); return i < 0 ? 99 : i; };

const cache = new WeakMap<TournamentView, EventClubs>();

export function getEventClubs(v: TournamentView): EventClubs {
  const hit = cache.get(v);
  if (hit) return hit;
  const info = new Map(getDataSet().teams.map((t) => [t.id, t]));

  const teams = new Map<number, ClubTeam>();
  for (const g of v.groups) for (const d of g.divisions) {
    d.standings.forEach((r, i) => {
      const t = teams.get(r.teamId) ?? { id: r.teamId, name: r.name, gender: g.gender, ageGroup: g.ageGroup, side: r.side, w: 0, d: 0, l: 0, stateRank: r.stateRank, groups: [], games: [] };
      t.w += r.w; t.d += r.d; t.l += r.l;
      t.groups.push({ label: d.label, place: i + 1, of: d.standings.length, ageKey: g.key, anchor: divisionAnchor(d.key) });
      teams.set(r.teamId, t);
    });
    for (const x of d.games) {
      teams.get(x.home)?.games.push({ id: x.id, date: x.date, opponent: x.away, side: v.sides[x.away] ?? null, us: x.hs, them: x.as });
      teams.get(x.away)?.games.push({ id: x.id, date: x.date, opponent: x.home, side: v.sides[x.home] ?? null, us: x.as, them: x.hs });
    }
  }

  const byClub = new Map<string, { teams: ClubTeam[]; verified: boolean; states: Map<string, number> }>();
  for (const t of teams.values()) {
    const i = info.get(t.id);
    const name = i?.club?.trim() || t.name;
    const c = byClub.get(name) ?? { teams: [], verified: false, states: new Map<string, number>() };
    t.games.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    c.teams.push(t);
    if (i?.clubVerified) c.verified = true;
    if (i?.state) c.states.set(i.state, (c.states.get(i.state) ?? 0) + 1);
    byClub.set(name, c);
  }

  const clubs: EventClub[] = [], unmatched: EventClub[] = [];
  for (const [name, c] of byClub) {
    const state = [...c.states].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    c.teams.sort((a, b) => a.gender.localeCompare(b.gender) || ageIndex(a.ageGroup) - ageIndex(b.ageGroup) || (b.side ?? "").localeCompare(a.side ?? "") || a.name.localeCompare(b.name));
    const base = { state: stateTag(state), california: isCalifornia(state) };
    // one team under an unconfirmed name is a team entry, not a club
    if (!c.verified && c.teams.length === 1) unmatched.push({ ...base, key: `team-${c.teams[0].id}`, name: c.teams[0].name, slug: null, teams: c.teams });
    else clubs.push({ ...base, key: name, name, slug: c.verified ? clubSlugFor(name) : null, teams: c.teams });
  }
  const byName = (a: EventClub, b: EventClub) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const out = { clubs: clubs.sort(byName), unmatched: unmatched.sort(byName) };
  cache.set(v, out);
  return out;
}
