/** /api/proven answers, computed per age group + gender; precomputed by scripts/build-precomputed.ts. */
import { getProvenRankings } from "./data";
import { getLeagueRanges } from "./about-charts";
import { readPrecomputed } from "./precomputed";

export interface ProvenResponse {
  teams: ReturnType<typeof getProvenRankings>["teams"];
  untested: Array<{ id: number; name: string; score: number; rank: number }>;
  untestedCount: number;
}

export function computeProven(ageGroup: string, gender: string): ProvenResponse {
  const { teams, untested } = getProvenRankings(ageGroup, gender, getLeagueRanges()?.teams);
  // the highest-rated teams that aren't tested enough yet (shown as a note)
  return { teams, untested: untested.slice(0, 10).map((t) => ({ id: t.id, name: t.name, score: t.score, rank: t.rank })), untestedCount: untested.length };
}

/** precomputed with the data build when it matches the snapshot: no snapshot load on a cold server */
export function getProven(ageGroup: string, gender: string): ProvenResponse {
  return readPrecomputed<Record<string, ProvenResponse>>("proven")?.[`${ageGroup}|${gender}`] ?? computeProven(ageGroup, gender);
}

/** every age group and gender the data build precomputes (scripts/build-precomputed.ts PROVEN_AGES) */
const PROVEN_GROUP_AGES = ["U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19", "U20"];
export interface ProvenMark { cross: { w: number; d: number; l: number }; range: [number, number] | null }
let provenMarks: Map<number, ProvenMark> | null = null;
/** proven teams across all age groups, with their record against other leagues and likely range
 *  (the rankings table's "Proven only" filter and the mark beside a team's name) */
export function getProvenMarks(): Map<number, ProvenMark> {
  if (provenMarks) return provenMarks;
  const pre = readPrecomputed<Record<string, ProvenResponse>>("proven");
  const out = new Map<number, ProvenMark>();
  for (const a of PROVEN_GROUP_AGES) for (const g of ["Boys", "Girls"]) {
    const group = pre?.[`${a}|${g}`] ?? computeProven(a, g);
    for (const t of group.teams) out.set(t.id, { cross: t.cross, range: t.range });
  }
  return (provenMarks = out);
}
