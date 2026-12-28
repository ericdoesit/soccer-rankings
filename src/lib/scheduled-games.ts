/**
 * Games scheduled for upcoming events (data/site/upcoming-games.json, exported from collected event
 * schedules by scripts/import-schedule-xlsx.py and scripts/pipeline/export-site-data.ts) and their
 * win / draw / loss chances from the same model as the event predictions (src/lib/predict.ts).
 */
import { AGE_ORDER, clubSlugFor } from "./explore";
import { getEventData, pairKey } from "./event-data";
import { forEvent, isNationalEvent, type Outcome } from "./predict";
import { getScheduledGames, type ScheduledGame } from "./schedule-file";
import type { PredGroup, PredMatch, PredTeam } from "./events";

export type { ScheduledGame };
export { getScheduledGames };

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

const getModel = () => { const d = getEventData(); return { data: d.source, rating: d.rating, weight: d.weight, fn: d.chances }; };

/** win / draw / loss chances for the home team, or null when a team is unknown or has no rating */
export function scheduledChances(g: ScheduledGame): Outcome | null {
  const { homeTeamId, awayTeamId } = g;
  if (homeTeamId === null || awayTeamId === null) return null;
  const { rating, weight, fn } = getModel();
  const a = rating.get(homeTeamId), b = rating.get(awayTeamId);
  return a === undefined || b === undefined ? null : forEvent(fn, g.event, g.date)(a, b, weight.get(homeTeamId), weight.get(awayTeamId));
}

/** win / draw / loss chances for any two rated teams, or null when either has no rating */
export function pairChances(a: number, b: number): Outcome | null {
  const { rating, weight, fn } = getModel();
  const x = rating.get(a), y = rating.get(b);
  return x === undefined || y === undefined ? null : fn(x, y, weight.get(a), weight.get(b));
}

/** whether a scheduled game's team is matched to one of our rated teams */
export function hasRating(teamId: number | null): boolean {
  return teamId !== null && getModel().rating.has(teamId);
}

let medians: { data: unknown; byDivision: Map<string, number> } | null = null;

/** the division's median team rating: a team without a rating ("no data") counts as an average team of its division */
export function divisionMedian(division: string): number {
  const model = getModel();
  if (!medians || medians.data !== model.data) medians = { data: model.data, byDivision: new Map() };
  let m = medians.byDivision.get(division);
  if (m === undefined) {
    const rs = getScheduledGames().filter((g) => g.division === division).flatMap((g) => [g.homeTeamId, g.awayTeamId])
      .filter((id): id is number => id !== null).map((id) => model.rating.get(id)).filter((r): r is number => r !== undefined).sort((a, b) => a - b);
    m = rs.length ? rs[Math.floor(rs.length / 2)] : 0;
    medians.byDivision.set(division, m);
  }
  return m;
}

/** win / draw / loss chances for a scheduled game's home team; teams without a rating count as their division's median team */
export function scheduledGameChances(g: ScheduledGame): Outcome {
  const { rating, weight, fn } = getModel();
  const w = (id: number | null) => (id !== null ? weight.get(id) : undefined);
  const r = (id: number | null) => { const v = id !== null ? rating.get(id) : undefined; return v ?? divisionMedian(g.division); };
  return forEvent(fn, g.event, g.date)(r(g.homeTeamId), r(g.awayTeamId), w(g.homeTeamId), w(g.awayTeamId));
}

// ---- the event page for a scheduled event: age groups → divisions (flights) → teams and games ----

export interface ScheduledDivisionTeam {
  key: string; name: string; teamId: number | null; club: string | null; clubSlug: string | null;
  rating: number | null; westRank: number | null; homeRank: string | null;
}
export interface ScheduledDivision { label: string; level: string; games: ScheduledGame[]; teams: ScheduledDivisionTeam[]; rated: number }
export interface ScheduledAgeGroup { key: string; gender: "Boys" | "Girls"; ageGroup: string; divisions: ScheduledDivision[] }
export interface ScheduledEventView { games: ScheduledGame[]; teams: number; ratedTeams: number; divisions: number; groups: ScheduledAgeGroup[] }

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
  const { team: teamOf, rating } = getEventData();
  const byDiv = new Map<string, ScheduledGame[]>();
  for (const g of games) byDiv.set(g.division, [...(byDiv.get(g.division) ?? []), g]);
  const groups = new Map<string, ScheduledAgeGroup>();
  const seen = new Set<string>();
  for (const [label, list] of byDiv) {
    const { gender, ageGroup, level } = parseDivision(label);
    // teams: the schedule's names, matched to our teams where we can (most appearances win a tie); best rating first
    const sides = new Map<string, Map<number, number>>();
    const entryClub = new Map<string, string>();
    for (const g of list) for (const [name, id] of [[g.home, g.homeTeamId], [g.away, g.awayTeamId]] as const) {
      const ids = sides.get(name) ?? new Map<number, number>();
      if (id !== null) ids.set(id, (ids.get(id) ?? 0) + 1);
      sides.set(name, ids);
    }
    for (const g of list) { if (g.homeClub) entryClub.set(g.home, g.homeClub); if (g.awayClub) entryClub.set(g.away, g.awayClub); }
    const teams: ScheduledDivisionTeam[] = [...sides].map(([name, ids]) => {
      const id = ids.size ? [...ids].sort((a, b) => b[1] - a[1])[0][0] : null;
      const team = id !== null ? teamOf(id) : undefined;
      const westRank = team?.listedRank ?? null;
      const named = team ? null : entryClub.get(name) ?? null;
      const homeRankNum = team && westRank === null ? team.homeRank : null;
      return { key: id !== null ? `id:${id}` : `name:${name}`, name: team?.name ?? name, teamId: id, club: team?.club ?? named,
        clubSlug: team ? (team.clubVerified && team.club ? team.slug : null) : named ? clubSlugFor(named) : null,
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
  const ratedIds = new Set<number>();
  for (const g of games) for (const id of [g.homeTeamId, g.awayTeamId]) if (id !== null && rating.has(id)) ratedIds.add(id);
  return { games, teams: seen.size, ratedTeams: ratedIds.size, divisions: out.reduce((n, g) => n + g.divisions.length, 0), groups: out };
}

// ---- group stage: the pools of a flight, simulated like the event prediction pages ----

/**
 * The pools of a division: teams that played each other in a complete round robin (groups of 4 or 5).
 * A name shared by two pools (the same team name twice in a division) is split on that name, so the
 * pools it bridges come out as separate groups.
 */
function pools(games: ScheduledGame[]): ScheduledGame[][] {
  const adj = new Map<string, Set<string>>();
  const link = (a: string, b: string) => { const s = adj.get(a) ?? new Set<string>(); s.add(b); adj.set(a, s); };
  for (const g of games) { link(g.home, g.away); link(g.away, g.home); }
  const seen = new Set<string>();
  const out: ScheduledGame[][] = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const comp = new Set<string>([start]);
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const u = stack.pop()!;
      for (const v of adj.get(u) ?? []) if (!seen.has(v)) { seen.add(v); comp.add(v); stack.push(v); }
    }
    const poolGames = games.filter((g) => comp.has(g.home));
    const n = comp.size;
    if (poolGames.length === (n * (n - 1)) / 2) { out.push(poolGames); continue; }
    // not one round robin: a shared team name bridges two pools
    let split: ScheduledGame[][] | null = null;
    for (const shared of comp) {
      const rest = new Set([...comp].filter((x) => x !== shared));
      const parts: Set<string>[] = [];
      const hit = new Set<string>();
      for (const x of rest) {
        if (hit.has(x)) continue;
        const part = new Set<string>([x]);
        const st = [x];
        hit.add(x);
        while (st.length) {
          const u = st.pop()!;
          for (const v of adj.get(u) ?? []) if (rest.has(v) && !hit.has(v)) { hit.add(v); part.add(v); st.push(v); }
        }
        parts.push(part);
      }
      if (parts.length < 2) continue;
      const cand = parts.map((p) => {
        const full = new Set([shared, ...p]);
        return games.filter((g) => full.has(g.home) && full.has(g.away));
      });
      if (cand.every((gs, i) => gs.length === ((parts[i].size + 1) * parts[i].size) / 2)) { split = cand; break; }
    }
    if (split) out.push(...split); else out.push(poolGames);
  }
  return out;
}

/** results already in for scheduled games (the same two teams within a day of the scheduled date), home score first */
let resultIndex: { data: unknown; byPair: Map<string, Array<{ date: string; home: number; hs: number; as: number }>> } | null = null;
export function scheduledResult(g: ScheduledGame): { home: number; away: number } | null {
  if (g.homeTeamId === null || g.awayTeamId === null) return null;
  const { source, results } = getEventData();
  if (!resultIndex || resultIndex.data !== source) {
    const byPair = new Map<string, Array<{ date: string; home: number; hs: number; as: number }>>();
    for (const [home, away, hs, as, date] of results) {
      const k = pairKey(home, away);
      byPair.set(k, [...(byPair.get(k) ?? []), { date, home, hs, as }]);
    }
    resultIndex = { data: source, byPair };
  }
  const day = Date.parse(g.date);
  const r = resultIndex.byPair.get(pairKey(g.homeTeamId, g.awayTeamId))?.find((x) => Math.abs(Date.parse(x.date) - day) <= 864e5);
  return r ? (r.home === g.homeTeamId ? { home: r.hs, away: r.as } : { home: r.as, away: r.hs }) : null;
}

/**
 * Winning a group takes several games, and a team rated too high is too high in all of them, so playing the
 * group out at the full rating gap makes favorites look too safe. Retested 2026-12-27 with the new chances on 196
 * finished groups at six ordinary tournaments (scripts/backtest-group-favorites.ts): full gap said 48%, won 44%;
 * 80% said 44%, won 45%; 60% (used with the old, too-sure chances) said 40%, won 46%. Single games keep the full gap.
 */
const GROUP_GAP = 0.8;

/** the same draw of random numbers for the same group, so the percentages don't change between visits */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export type GroupCall =
  | { kind: "favorite" | "close" | "won"; first: PredTeam; second: PredTeam | null }
  | { kind: "unknown" };
/** who we expect to win a group: no name when over a quarter of its teams have no rating, "close" within 5 points */
export function groupCall(g: PredGroup): GroupCall {
  const [first, second] = g.teams;
  if (!first) return { kind: "unknown" };
  if (g.matches.length > 0 && g.matches.every((m) => m.result)) return { kind: "won", first, second: second ?? null };
  if (g.teams.filter((t) => t.rating !== null).length / g.teams.length < 0.75) return { kind: "unknown" };
  return { kind: second && (first.winGroup ?? 0) - (second.winGroup ?? 0) < 0.05 ? "close" : "favorite", first, second: second ?? null };
}

let predictionCache: { data: unknown; byLabel: Map<string, PredGroup[]> } | null = null;

/**
 * A flight's groups with the predicted outcome, same model as the event prediction pages: each team's
 * chance to win its group and expected points from 10,000 simulated round robins, and the win / draw /
 * loss chances of every game. Teams without a rating count as the division's median rated team ("no
 * data"), as in the event predictions.
 */
export function scheduledGroupPredictions(d: ScheduledDivision): PredGroup[] {
  const model = getModel();
  if (!predictionCache || predictionCache.data !== model.data) predictionCache = { data: model.data, byLabel: new Map() };
  const event = d.games[0]?.event ?? "", cacheKey = `${event}|${d.label}`;
  const hit = predictionCache.byLabel.get(cacheKey);
  if (hit) return hit;
  const teamOf = getEventData().team;
  const rating = model.rating;
  const fn = forEvent(model.fn, event, d.games[0]?.date);
  const median = divisionMedian(d.label);

  const groups = pools(d.games).sort((a, b) => Math.min(...a.map((g) => g.id)) - Math.min(...b.map((g) => g.id)));
  const out = groups.map((games, gi): PredGroup => {
    const entries = new Map<string, { pred: PredTeam; rating: number; weight?: number }>();
    const get = (name: string, teamId: number | null) => {
      const key = teamId !== null ? `id:${teamId}` : `name:${name}`;
      let e = entries.get(key);
      if (!e) {
        const t = teamId !== null ? teamOf(teamId) : undefined;
        const display = t?.name ?? name;
        const r = teamId !== null ? rating.get(teamId) ?? null : null;
        e = { rating: r ?? median, weight: teamId !== null ? model.weight.get(teamId) : undefined, pred: { club: display, team: display, label: display, teamId, matchedName: t?.sourceName ?? null,
          match: teamId !== null ? "id" : "none", rating: r, assumedRating: r === null ? median : null, record: null, rankInDivision: null } };
        entries.set(key, e);
      }
      return e;
    };
    const sides = games.map((g) => ({ g, a: get(g.home, g.homeTeamId), b: get(g.away, g.awayTeamId) }));
    // labels are React keys and the left/right swap test in MatchRow: keep them unique inside the group
    const used = new Map<string, number>();
    for (const e of entries.values()) {
      const n = used.get(e.pred.label) ?? 0;
      used.set(e.pred.label, n + 1);
      if (n > 0) e.pred.label = `${e.pred.label} (${n + 1})`;
    }
    // 10,000 simulated round robins: 3 points a win, 1 a draw; a tie for first splits the win
    const list = [...entries.values()];
    const index = new Map(list.map((e, i) => [e, i]));
    const firsts = new Array(list.length).fill(0);
    const points = new Array(list.length).fill(0);
    const RUNS = 10000;
    const random = seeded(`${cacheKey}|${gi}`);
    // national events already count 60% of the gap in every game
    const keep = games.length === 1 || isNationalEvent(event, d.games[0]?.date) ? 1 : GROUP_GAP;
    const plays = sides.map(({ g, a, b }) => {
      const mid = (a.rating + b.rating) / 2, r = scheduledResult(g);
      const o = r ? { win: Number(r.home > r.away), draw: Number(r.home === r.away) } : fn(mid + (a.rating - mid) * keep, mid + (b.rating - mid) * keep, a.weight, b.weight);
      return { i: index.get(a)!, j: index.get(b)!, win: o.win, draw: o.draw };
    });
    const n = list.length, p = new Int32Array(n);
    for (let k = 0; k < RUNS; k++) {
      p.fill(0);
      for (const { i, j, win, draw } of plays) {
        const x = random();
        if (x < win) p[i] += 3; else if (x < win + draw) { p[i]++; p[j]++; } else p[j] += 3;
      }
      let top = 0, tied = 0;
      for (let i = 0; i < n; i++) { points[i] += p[i]; if (p[i] > top) { top = p[i]; tied = 1; } else if (p[i] === top) tied++; }
      let pick = Math.floor(random() * tied);
      for (let i = 0; i < n; i++) if (p[i] === top && pick-- === 0) { firsts[i]++; break; }
    }
    list.forEach((e, i) => { e.pred.winGroup = firsts[i] / RUNS; e.pred.expPoints = points[i] / RUNS; });
    const matches: PredMatch[] = sides.map(({ g, a, b }) => {
      const o = fn(a.rating, b.rating, a.weight, b.weight), r = scheduledResult(g);
      return { a: a.pred, b: b.pred, win: o.win, draw: o.draw, loss: o.loss, margin: o.margin,
        schedule: { match: String(g.id), date: g.date, time: g.time, field: g.location, home: a.pred.label }, result: r && { a: r.home, b: r.away }, hindsight: Boolean(r) };
    });
    return { name: `Group ${gi + 1}`, kind: "round-robin",
      teams: [...list].sort((x, y) => (y.pred.winGroup ?? 0) - (x.pred.winGroup ?? 0)).map((e) => e.pred), matches };
  });
  predictionCache.byLabel.set(cacheKey, out);
  return out;
}
