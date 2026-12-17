/**
 * A team's rating and California rank through the season, for the team page chart.
 * Ratings per week come from scripts/pipeline/build-rating-history.ts (data/site/history): each
 * one uses only games played before that Monday. The rank each week is the team's place among
 * the teams listed today in its age group and gender (src/lib/scope.ts), by that week's ratings.
 */
import fs from "node:fs";
import path from "node:path";
import { getRankings } from "./data";

interface HistoryFile { weeks: string[]; teams: Record<string, Array<number | null>> }
export interface HistoryPoint { date: string; rating: number | null; rank: number | null; of: number }

const cache = new Map<string, { mtime: number; file: HistoryFile; ranks: Map<number, Array<number | null>>; counts: number[] }>();

function load(gender: string, ageGroup: string) {
  const key = `${gender}-${ageGroup}`;
  const f = path.join(process.cwd(), "data", "site", "history", `${key}.json`);
  let mtime: number;
  try { mtime = fs.statSync(f).mtimeMs; } catch { return null; }
  const hit = cache.get(key);
  if (hit && hit.mtime === mtime) return hit;
  const file = JSON.parse(fs.readFileSync(f, "utf8")) as HistoryFile;
  // rank among today's listed teams (visiting teams take no number)
  const listed = getRankings({ ageGroup, gender, limit: Number.MAX_SAFE_INTEGER }).filter((t) => !t.visiting).map((t) => t.id);
  const ranks = new Map<number, Array<number | null>>(listed.map((id) => [id, file.weeks.map(() => null)]));
  const counts = file.weeks.map((_, w) => {
    const rated = listed.filter((id) => file.teams[id]?.[w] != null).sort((a, b) => file.teams[b][w]! - file.teams[a][w]!);
    rated.forEach((id, i) => { ranks.get(id)![w] = i + 1; });
    return rated.length;
  });
  const value = { mtime, file, ranks, counts };
  cache.set(key, value);
  return value;
}

/** the team's points, oldest first, or null when there is no history for it */
export function getRatingHistory(teamId: number, gender: string, ageGroup: string): HistoryPoint[] | null {
  const h = load(gender, ageGroup);
  const scores = h?.file.teams[teamId];
  if (!h || !scores) return null;
  const ranks = h.ranks.get(teamId);
  const points = h.file.weeks.map((date, w) => ({ date, rating: scores[w], rank: ranks?.[w] ?? null, of: h.counts[w] }));
  // start at the team's first rated week
  const first = points.findIndex((p) => p.rating !== null);
  return first < 0 ? null : points.slice(first);
}
