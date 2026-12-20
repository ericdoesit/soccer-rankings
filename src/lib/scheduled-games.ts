/**
 * Games scheduled for upcoming events (data/site/upcoming-games.json, exported from collected event
 * schedules by scripts/import-schedule-xlsx.py and scripts/pipeline/export-site-data.ts) and their
 * win / draw / loss chances from the same model as the event predictions (src/lib/predict.ts).
 */
import fs from "fs";
import path from "path";
import { getDataSet } from "./data";
import { outcomeModel, type Outcome } from "./predict";

export interface ScheduledGame {
  id: number; date: string; time: string; home: string; away: string;
  location: string; division: string; event: string;
  homeTeamId: number | null; awayTeamId: number | null;
}

const FILE = path.join(process.cwd(), "data", "site", "upcoming-games.json");
let cached: { mtime: number; games: ScheduledGame[] } | null = null;

/** every scheduled game, soonest first (re-read when the file changes) */
export function getScheduledGames(): ScheduledGame[] {
  try {
    const mtime = fs.statSync(FILE).mtimeMs;
    if (!cached || cached.mtime !== mtime) cached = { mtime, games: JSON.parse(fs.readFileSync(FILE, "utf8")) as ScheduledGame[] };
    return cached.games;
  } catch { return []; }
}

let counts: { games: ScheduledGame[]; byEvent: Map<string, number> } | null = null;
function eventCounts(): Map<string, number> {
  const games = getScheduledGames();
  if (!counts || counts.games !== games) {
    const byEvent = new Map<string, number>();
    for (const g of games) { const k = g.event.trim().toLowerCase(); byEvent.set(k, (byEvent.get(k) ?? 0) + 1); }
    counts = { games, byEvent };
  }
  return counts.byEvent;
}

/** the schedule's event name is the event name without its age suffix: "SOCAL State Cup 2027 - Youngers" for "… - Youngers - U7 - U14" */
const sameEvent = (eventName: string, scheduled: string) =>
  scheduled === eventName || eventName.startsWith(`${scheduled} -`) || scheduled.startsWith(`${eventName} -`);

/** how many scheduled games an event has (0 when its schedule isn't collected) */
export function scheduledGameCount(eventName: string): number {
  const name = eventName.trim().toLowerCase();
  let n = 0;
  for (const [ev, c] of eventCounts()) if (sameEvent(name, ev)) n += c;
  return n;
}

/** scheduled games of one event, in schedule order (date, time, match number) */
export function scheduledGamesForEvent(eventName: string): ScheduledGame[] {
  const name = eventName.trim().toLowerCase();
  return getScheduledGames().filter((g) => sameEvent(name, g.event.trim().toLowerCase()));
}

type Model = { data: unknown; rating: Map<number, number>; fn: (a: number, b: number) => Outcome };
let model: Model | null = null;
function getModel(): Model {
  const ds = getDataSet();
  if (!model || model.data !== ds) {
    const rating = new Map(ds.rankings.map((r) => [r.teamId, r.score]));
    const since = new Date(Date.now() - 455 * 864e5).toISOString().slice(0, 10);
    model = { data: ds, rating, fn: outcomeModel(ds.games.filter((g) => g.status === "completed") as never, rating, since) };
  }
  return model;
}

/** win / draw / loss chances for the home team, or null when a team is unknown or has no rating */
export function scheduledChances(homeTeamId: number | null, awayTeamId: number | null): Outcome | null {
  if (homeTeamId === null || awayTeamId === null) return null;
  const { rating, fn } = getModel();
  const a = rating.get(homeTeamId), b = rating.get(awayTeamId);
  return a === undefined || b === undefined ? null : fn(a, b);
}

/** whether a scheduled game's team is matched to one of our rated teams */
export function hasRating(teamId: number | null): boolean {
  return teamId !== null && getModel().rating.has(teamId);
}
