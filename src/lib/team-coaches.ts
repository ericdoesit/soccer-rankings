import fs from "fs";
import path from "path";

/** Head coaches by team id (data/site/team-coaches.json), re-read when the file changes */
const FILE = path.join(process.cwd(), "data", "site", "team-coaches.json");
let cache: { mtime: number; byId: Map<number, string> } | null = null;

function load(): Map<number, string> {
  let mtime = 0;
  try { mtime = fs.statSync(FILE).mtimeMs; } catch { return new Map(); }
  if (cache && cache.mtime === mtime) return cache.byId;
  const byId = new Map<number, string>();
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf-8")) as Record<string, { coach?: string } | unknown>;
    for (const [k, v] of Object.entries(raw)) {
      const coach = (v as { coach?: string })?.coach;
      // shown the same way for every team: "Coach Aaron", "Coach Alex Walsh"
      if (/^\d+$/.test(k) && coach) byId.set(Number(k), /^coach(es)?\b/i.test(coach) ? coach : `Coach ${coach}`);
    }
  } catch { /* keep empty */ }
  cache = { mtime, byId };
  return byId;
}

export function coachFor(extTeamId: number | undefined | null): string | null {
  return extTeamId ? load().get(extTeamId) ?? null : null;
}

/** a surname guessed from the team's registered names (data/site/coach-hints.json), when no coach is confirmed */
const HINTS = path.join(process.cwd(), "data", "site", "coach-hints.json");
let hintCache: { mtime: number; map: Record<string, string> } | null = null;
export function coachHintFor(extTeamId: number | undefined | null): string | null {
  if (!extTeamId || coachFor(extTeamId)) return null;
  try {
    const mtime = fs.statSync(HINTS).mtimeMs;
    if (!hintCache || hintCache.mtime !== mtime) hintCache = { mtime, map: JSON.parse(fs.readFileSync(HINTS, "utf-8")) };
  } catch { return null; }
  return hintCache.map[String(extTeamId)] ?? null;
}
