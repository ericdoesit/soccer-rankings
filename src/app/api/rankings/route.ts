import { getRankings, getLeagues, getLeagueStrength, getCoverage } from "@/lib/data";
import { DATA_CACHE } from "@/lib/cache-headers";
import { getProvenMarks } from "@/lib/proven";

const MAX_LIMIT = 500;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get("leagues") === "list") {
    return Response.json(getLeagues(), { headers: DATA_CACHE });
  }
  // listed teams per state / region (which places the filter offers)
  if (searchParams.get("coverage")) {
    return Response.json(getCoverage(), { headers: DATA_CACHE });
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
  const all = getRankings({
    region: searchParams.get("region") ?? undefined,
    ageGroup: searchParams.get("ageGroup") ?? undefined,
    gender: searchParams.get("gender") ?? undefined,
    league: searchParams.get("league") ?? undefined,
    program: searchParams.get("program") ?? undefined,
    search,
    onlyIds: searchParams.get("proven") === "1" ? new Set(marks.keys()) : undefined,
    limit: Number.MAX_SAFE_INTEGER,
    offset: 0,
  });

  // Total matching rows go in a header so clients can paginate without
  // downloading every row.
  const rows = all.slice(offset, offset + limit).map((t) => ({ ...t, proven: marks.get(t.id) ?? null }));
  return Response.json(rows, {
    headers: { "X-Total-Count": String(all.length), ...DATA_CACHE },
  });
}
