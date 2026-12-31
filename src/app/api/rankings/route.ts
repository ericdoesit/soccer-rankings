import { getRankings, getLeagues, getLeagueStrength, getCoverage } from "@/lib/data";
import { DATA_CACHE } from "@/lib/cache-headers";
import { getProvenMarks } from "@/lib/proven";
import { getLeaguePage } from "@/lib/page-data";
import { SCOPE, isHomeState } from "@/lib/scope";

const MAX_LIMIT = 500;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get("leagues") === "list") {
    return Response.json(getLeagues(), { headers: DATA_CACHE });
  }
  // listed teams per state / region (which places the filter offers)
  if (searchParams.get("coverage")) {
    return Response.json({ ...getCoverage(), homeStates: SCOPE.homeStates }, { headers: DATA_CACHE });
  }
  // league comparison for one age group + gender
  if (searchParams.get("strength")) {
    const age = searchParams.get("ageGroup"), gender = searchParams.get("gender");
    if (!age || !gender || age === "All" || gender === "Both") return Response.json([]);
    return Response.json(getLeagueStrength(age, gender), { headers: DATA_CACHE });
  }

  // limit 1..MAX_LIMIT (default 50), offset >= 0; junk values fall back to defaults
  const int = (v: string | null, fallback: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) ? n : fallback;
  };
  const limit = Math.min(Math.max(int(searchParams.get("limit"), 50), 1), MAX_LIMIT);
  const offset = Math.max(int(searchParams.get("offset"), 0), 0);
  const search = searchParams.get("search")?.slice(0, 100) || undefined;

  // proven: 8+ games in the last 15 months against teams from other leagues (src/lib/data.ts)
  const marks = getProvenMarks();
  // a local league ("league:socal-soccer-league") keeps the teams that play in it this season;
  // "proven only" narrows further
  const program = searchParams.get("program") ?? "";
  let onlyIds: Set<number> | undefined = searchParams.get("proven") === "1" ? new Set(marks.keys()) : undefined;
  if (program.startsWith("league:")) {
    const groups = getLeaguePage(program.slice(7))?.rankings?.groups ?? {};
    const inLeague = new Set(Object.values(groups).flatMap((rows) => rows.map((r) => r.teamId)));
    onlyIds = onlyIds ? new Set([...inLeague].filter((id) => onlyIds!.has(id))) : inLeague;
  }
  const all = getRankings({
    region: searchParams.get("region") ?? undefined,
    ageGroup: searchParams.get("ageGroup") ?? undefined,
    gender: searchParams.get("gender") ?? undefined,
    league: searchParams.get("league") ?? undefined,
    program: program.startsWith("league:") ? undefined : program || undefined,
    search,
    onlyIds,
    limit: Number.MAX_SAFE_INTEGER,
    offset: 0,
  });

  // Total matching rows go in a header so clients can paginate without
  // downloading every row.
  const rows = all.slice(offset, offset + limit).map((t) => ({
    ...t,
    homeRank: t.visiting && !isHomeState(t.visiting) ? undefined : t.homeRank,
    proven: marks.get(t.id) ?? null,
  }));
  return Response.json(rows, {
    headers: { "X-Total-Count": String(all.length), ...DATA_CACHE },
  });
}
