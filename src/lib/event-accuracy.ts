/**
 * How well the ratings called a finished tournament, from scripts/event-accuracy.ts
 * (data/predictions/event-accuracy.json, shipped in the data release). Every game was predicted
 * by ratings built only from games played before the tournament's first day.
 */
import fs from "fs";
import path from "path";
import { getPastEvents } from "./past-events";
import { inScopeEvent } from "./scope";

export interface EventAccStats {
  /** games graded (both teams rated) */
  n: number;
  /** games with a winner */
  decided: number;
  /** the most likely result (win / draw / loss) happened */
  right: number;
  /** the higher-rated team won (of decided) */
  favWon: number;
  /** favorite wins expected from the predicted chances (of decided) */
  expFavWon: number;
  draws: number;
  logLoss: number;
  /** average miss on the goal margin */
  mae: number;
}
export interface EventAccuracy {
  name: string; start: string; end: string;
  /** ratings use games before this date */
  ratingsBefore: string;
  games: number; unrated: number;
  overall: EventAccStats;
  /** both teams with 4+ earlier games */
  established: EventAccStats;
  /** "BU11" → stats */
  byAge: Record<string, EventAccStats>;
  /** favorite's chance to win (games with a winner, established teams), 10-point bands */
  calibration: Array<{ from: number; n: number; expected: number; won: number }>;
  upsets: Array<{ date: string; favorite: string; underdog: string; chance: number; score: string }>;
  totalUpsets: number;
}
export interface EventAccuracyFile { generated: string; events: Record<string, EventAccuracy> }

const FILE = path.join(process.cwd(), "data", "predictions", "event-accuracy.json");
let cache: { mtime: number; value: EventAccuracyFile } | null = null;

function readFile(): EventAccuracyFile | null {
  try {
    const mtime = fs.statSync(FILE).mtimeMs;
    if (cache?.mtime !== mtime) cache = { mtime, value: JSON.parse(fs.readFileSync(FILE, "utf8")) };
    return cache.value;
  } catch {
    return null;
  }
}

export function getEventAccuracy(name: string): EventAccuracy | null {
  const file = readFile();
  return file?.events[name] ?? file?.events[name.trim()] ?? null;
}

/** every graded tournament the Events page shows (the home page adds them up) */
export function getAllEventAccuracy(): EventAccuracy[] {
  const shown = new Set(getPastEvents().map((e) => e.name));
  return Object.values(readFile()?.events ?? {}).filter((e) => inScopeEvent(e.name) || shown.has(e.name));
}
