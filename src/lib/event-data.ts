/**
 * What the event pages and the Predictions page need about teams, without the ~110 MB snapshot: names, clubs, ranks,
 * ratings, the chance table and the results already in. Prepared by scripts/build-precomputed.ts (events.json);
 * computed from the snapshot when that file is missing, or was made from another snapshot or another set of scheduled games.
 */
import fs from "fs";
import path from "path";
import { getDataSet, getHomeRank } from "./data";
import { clubSlugFor, getListedRank, stateRankLabel } from "./explore";
import { chances, evidenceWeights, type Chances } from "./predict";
import { readPrecomputed } from "./precomputed";
import { getScheduledGames, type ScheduledGame } from "./schedule-file";

export interface EventTeam {
  name: string; club: string; clubVerified: boolean; sourceName: string | null; state: string;
  slug: string | null; listedRank: number | null; homeRank: number | null; rankLabel: string | null;
}
export interface EventDataFile {
  /** which scheduled games this was made for */
  schedule: string;
  /** teams in a scheduled game or in a prediction file */
  teams: Record<string, EventTeam>;
  /** every rated team */
  ratings: Record<string, number>;
  /** evidence behind each rating (predict.ts evidenceWeights) */
  weights: Record<string, number>;
  /** completed games between two teams that are scheduled to meet: [home id, away id, home score, away score, date] */
  results: Array<[number, number, number, number, string]>;
}
export interface EventData {
  source: object; team: (id: number) => EventTeam | undefined; rating: Map<number, number>;
  /** evidence behind a team's rating */
  weight: Map<number, number>; chances: Chances; results: EventDataFile["results"];
}

export const pairKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const scheduleKey = (games: ScheduledGame[]) => {
  let h = games.length;
  for (const g of games) h = (Math.imul(h, 31) + g.id + (g.homeTeamId ?? 0) + (g.awayTeamId ?? 0)) | 0;
  return `${games.length}:${h}`;
};

function predictionTeamIds(): number[] {
  const dir = path.join(process.cwd(), "data", "predictions");
  const ids = new Set<number>();
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!/^\d+\.json$/.test(f)) continue;
      for (const m of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/"teamId":\s*(\d+)/g)) ids.add(Number(m[1]));
    }
  } catch { /* no predictions */ }
  return [...ids];
}

export function computeEventData(): EventDataFile {
  const ds = getDataSet(), games = getScheduledGames();
  const rating = new Map(ds.rankings.map((r) => [r.teamId, r.score]));
  const weight = evidenceWeights(ds.games.filter((g) => g.status === "completed" && g.date));
  const wanted = new Set<string>(), ids = new Set<number>(predictionTeamIds());
  for (const g of games) {
    for (const id of [g.homeTeamId, g.awayTeamId]) if (id !== null) ids.add(id);
    if (g.homeTeamId !== null && g.awayTeamId !== null) wanted.add(pairKey(g.homeTeamId, g.awayTeamId));
  }
  const teams: EventDataFile["teams"] = {};
  for (const t of ds.teams) {
    if (!ids.has(t.id)) continue;
    teams[t.id] = { name: t.name, club: t.club ?? "", clubVerified: Boolean(t.clubVerified), sourceName: t.sourceName ?? null, state: t.state ?? "",
      slug: t.club ? clubSlugFor(t.club) : null, listedRank: getListedRank(t.id), homeRank: getHomeRank(t.id), rankLabel: stateRankLabel(t.id) };
  }
  return { schedule: scheduleKey(games), teams, ratings: Object.fromEntries(rating), weights: Object.fromEntries([...weight].map(([id, w]) => [id, Math.round(w * 100) / 100])),
    results: ds.games.filter((g) => g.status === "completed" && wanted.has(pairKey(g.team1Id, g.team2Id))).map((g) => [g.team1Id, g.team2Id, g.team1Score, g.team2Score, g.date]) };
}

let last: { file: EventDataFile; games: ScheduledGame[]; data: EventData } | null = null;
let computed: { from: unknown; games: ScheduledGame[]; file: EventDataFile } | null = null;

export function getEventData(): EventData {
  const games = getScheduledGames();
  const pre = readPrecomputed<EventDataFile>("events");
  if (last && last.file === pre && last.games === games) return last.data;
  let file: EventDataFile;
  if (pre && pre.weights && pre.schedule === scheduleKey(games)) file = pre;
  else {
    const ds = getDataSet();
    if (!computed || computed.from !== ds || computed.games !== games) computed = { from: ds, games, file: computeEventData() };
    file = computed.file;
  }
  if (last && last.file === file && last.games === games) return last.data;
  const rating = new Map(Object.entries(file.ratings).map(([k, v]) => [Number(k), v]));
  const data: EventData = { source: file, team: (id) => file.teams[id], rating, weight: new Map(Object.entries(file.weights).map(([k, v]) => [Number(k), v])), chances, results: file.results };
  last = { file, games, data };
  return data;
}
