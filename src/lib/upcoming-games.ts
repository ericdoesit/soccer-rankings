import { getMlsPredictions, type MlsPick } from "./mlsnext";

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
  return out.sort((a, b) => a.startTime.localeCompare(b.startTime)).slice(0, limit);
}
