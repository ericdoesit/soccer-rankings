/**
 * Summaries of the teams a visitor follows (ids kept in their browser, src/lib/follow.ts):
 *   GET /api/teams?ids=123,456
 * rank and rating now, rank change since last week, the last game, and the next predicted game
 * where we have one (MLS NEXT).
 */
import { getTeamById } from "@/lib/data";
import { getListedRank } from "@/lib/explore";
import { getRatingHistory } from "@/lib/rating-history";
import { getMlsPredictions } from "@/lib/mlsnext";
import { DATA_CACHE } from "@/lib/cache-headers";

const MAX_IDS = 25;

export async function GET(request: Request) {
  const ids = [...new Set((new URL(request.url).searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_IDS);
  if (!ids.length) return Response.json([]);

  const picks = (getMlsPredictions()?.conferences ?? []).flatMap((c) => c.upcoming);
  const today = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const id of ids) {
    const team = getTeamById(id);
    if (!team) continue;
    const rank = getListedRank(id);
    const hist = getRatingHistory(id, team.gender, team.ageGroup);
    // last week's rank: the point before today's
    const lastWeek = hist && hist.length >= 2 ? hist[hist.length - 2].rank : null;
    const g = team.games[0];
    const next = picks.filter((p) => p.date >= today && (p.homeTeamId === id || p.awayTeamId === id)).sort((a, b) => a.date.localeCompare(b.date))[0];
    out.push({
      id, name: team.name, club: team.club, ageGroup: team.ageGroup, gender: team.gender, state: team.state,
      rating: team.score, rank, notRankedReason: rank === null ? team.notRankedReason ?? null : null, games: team.gamesPlayed, record: `${team.wins}-${team.losses}-${team.draws}`, rankChange: rank !== null && lastWeek !== null ? lastWeek - rank : null,
      last: g ? { matchId: g.id, date: g.date, opponent: g.opponentName, opponentId: g.opponentId, us: g.teamScore, them: g.opponentScore, result: g.result, event: g.tournamentName } : null,
      next: next ? {
        date: next.date, opponent: next.homeTeamId === id ? next.away : next.home,
        win: next.homeTeamId === id ? next.win : next.loss, draw: next.draw, loss: next.homeTeamId === id ? next.loss : next.win,
      } : null,
    });
  }
  return Response.json(out, { headers: DATA_CACHE });
}
