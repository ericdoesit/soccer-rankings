/**
 * "Find your team" on the Predictions page:
 *   GET /api/team-plan?club=<name>          the club's ranked teams
 *   GET /api/team-plan?team=<id>            its next games with chances, and its last results
 *   GET /api/team-plan?team=<id>&against=…  opponents matching the text, each with the team's chances
 */
import { findOpponents, getFinderTeams, getTeamPlan } from "@/lib/team-plan";
import { DATA_CACHE } from "@/lib/cache-headers";

// games drop off the list once their day has passed, so answers are kept for an hour, not until the next deploy
const HOUR = { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=600" };

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const club = sp.get("club")?.slice(0, 120);
  if (club) return Response.json(getFinderTeams(club), { headers: DATA_CACHE });
  const id = Number(sp.get("team"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "team or club is required" }, { status: 400 });
  const against = sp.get("against")?.slice(0, 80);
  if (against) return Response.json(findOpponents(id, against), { headers: DATA_CACHE });
  const plan = getTeamPlan(id);
  return plan ? Response.json(plan, { headers: HOUR }) : Response.json({ error: "team not found" }, { status: 404 });
}
