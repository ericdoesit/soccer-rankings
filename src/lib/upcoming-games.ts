import { getMlsPredictions, type MlsPick } from "./mlsnext";
import { getScheduledGames, scheduledChances } from "./scheduled-games";

/**
 * Scheduled games still to be played for these teams, soonest first: the MLS NEXT league games and
 * tournament games from collected event schedules (data/site/upcoming-games.json), each with our
 * predicted chances when both teams have a rating. Empty out of season: pages show nothing then.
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
  for (const s of getScheduledGames()) {
    if (s.date < today || seen.has(s.id)) continue;
    if (!((s.homeTeamId && ids.has(s.homeTeamId)) || (s.awayTeamId && ids.has(s.awayTeamId)))) continue;
    seen.add(s.id);
    const c = scheduledChances(s.homeTeamId, s.awayTeamId);
    out.push({ matchId: s.id, date: s.date, startTime: `${s.date} ${s.time}`, home: s.home, away: s.away,
      homeTeamId: s.homeTeamId, awayTeamId: s.awayTeamId,
      win: c?.win ?? 0, draw: c?.draw ?? 0, loss: c?.loss ?? 0, margin: c?.margin ?? 0, location: s.location, kind: "flex", noData: !c,
      time: s.time, event: s.event, division: s.division });
  }
  return out.sort((a, b) => a.startTime.localeCompare(b.startTime)).slice(0, limit);
}
