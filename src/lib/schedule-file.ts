/** data/site/upcoming-games.json: every scheduled game from the collected event schedules */
import fs from "fs";
import path from "path";

export interface ScheduledGame {
  id: number; date: string; time: string; home: string; away: string;
  location: string; division: string; event: string;
  homeTeamId: number | null; awayTeamId: number | null;
  /** the club in the entry's name, for an entry that isn't tied to one team */
  homeClub?: string; awayClub?: string;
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
