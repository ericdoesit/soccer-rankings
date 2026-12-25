import fs from "fs";
import path from "path";

/** A club leader whose name and role were read on the club's own website (data/site/club-leaders.json) */
export interface ClubLeader {
  name: string;
  /** President, CEO, Executive Director, Sporting Director, Director of Soccer, Director of Coaching, Technical Director, Academy Director, Club Director, Director (of one side) */
  role: string;
  /** set when the job covers only the girls' or only the boys' side */
  side?: "girls" | "boys";
  /** the club page that names them, and the day it was read (YYYY-MM-DD) */
  url: string;
  checked: string;
}

/** by club slug, re-read when the file changes */
const FILE = path.join(process.cwd(), "data", "site", "club-leaders.json");
let cache: { mtime: number; bySlug: Record<string, ClubLeader[]> } | null = null;

export function leadersFor(clubSlug: string): ClubLeader[] {
  try {
    const mtime = fs.statSync(FILE).mtimeMs;
    if (!cache || cache.mtime !== mtime) cache = { mtime, bySlug: JSON.parse(fs.readFileSync(FILE, "utf-8")) };
  } catch { return []; }
  return cache.bySlug[clubSlug] ?? [];
}
