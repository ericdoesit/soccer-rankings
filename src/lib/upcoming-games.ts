import fs from "fs";
import path from "path";
import { getDataSet } from "./data";
import { outcomeModel } from "./predict";
import { getMlsPredictions, type MlsPick } from "./mlsnext";

/** scheduled event games for teams (data/site/upcoming-games.json): no chances, just when and where */
interface Scheduled { id: number; date: string; time: string; home: string; away: string; location: string; division: string; event: string; homeTeamId: number | null; awayTeamId: number | null }
function scheduledGames(): Scheduled[] {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "site", "upcoming-games.json"), "utf8")); } catch { return []; }
}

/**
 * Scheduled games still to be played for these teams, soonest first. Today these are the MLS NEXT
 * league games (with our predicted chances); other leagues and tournaments appear here once their
 * schedules are collected. Empty out of season: pages show nothing then.
 */
export function getUpcomingGames(teamIds: number[], limit = 12): MlsPick[] {
  const ids = new Set(teamIds);
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set<number>();
  const out: MlsPick[] = [];
  for (const c of getMlsPredictions()?.conferences ?? []) {
    for (const p of c.upcoming) {
      if (p.date < today || seen.has(p.matchId)) continue;
      if ((p.homeTeamId && ids.has(p.homeTeamId)) || (p.awayTeamId && ids.has(p.awayTeamId))) { seen.add(p.matchId); out.push(p); }
    }
  }
  const chances = scheduledChances();
  for (const s of scheduledGames()) {
    if (s.date < today || seen.has(s.id)) continue;
    if (!((s.homeTeamId && ids.has(s.homeTeamId)) || (s.awayTeamId && ids.has(s.awayTeamId)))) continue;
    seen.add(s.id);
    const c = s.homeTeamId && s.awayTeamId ? chances(s.homeTeamId, s.awayTeamId) : null;
    out.push({ matchId: s.id, date: s.date, startTime: `${s.date} ${s.time}`, home: s.home, away: s.away,
      homeTeamId: s.homeTeamId, awayTeamId: s.awayTeamId,
      win: c?.win ?? 0, draw: c?.draw ?? 0, loss: c?.loss ?? 0, margin: c?.margin ?? 0, location: s.location, kind: "flex", noData: !c,
      time: s.time, event: s.event, division: s.division });
  }
  return out.sort((a, b) => a.startTime.localeCompare(b.startTime)).slice(0, limit);
}

/** win / draw / loss chances from the two teams' ratings (the same model as the event predictions) */
let modelCache: { data: unknown; rating: Map<number, number>; fn: (a: number, b: number) => { win: number; draw: number; loss: number; margin: number } } | null = null;
function scheduledChances() {
  const ds = getDataSet();
  if (!modelCache || modelCache.data !== ds) {
    const rating = new Map(ds.rankings.map((r) => [r.teamId, r.score]));
    const since = new Date(Date.now() - 455 * 864e5).toISOString().slice(0, 10);
    modelCache = { data: ds, rating, fn: outcomeModel(ds.games.filter((g) => g.status === "completed") as never, rating, since) };
  }
  const { fn, rating } = modelCache;
  return (home: number, away: number) => {
    const a = rating.get(home), b = rating.get(away);
    return a === undefined || b === undefined ? null : fn(a, b);
  };
}
