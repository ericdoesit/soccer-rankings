import fs from "fs";
import path from "path";
import { getDataSet, type DataSet } from "@/lib/data";
import { tidyEventName } from "./names";

/**
 * Extra description for a team page, from the event schedules (data/site/schedules): the divisions
 * it plays in this season, its home fields, and, for a team listed without a club, the club whose
 * teams use the same home fields (a hint, not a fact).
 */
export interface TeamContext {
  extTeamId: number;
  otherNames: string[];
  divisions: Array<{ event: string; division: string }>;
  homeFields: Array<{ field: string; games: number }>;
  /** only for teams without a confirmed club */
  likelyClub: { club: string; games: number; field: string } | null;
}

const ROOT = process.cwd();
const DISC = path.join(ROOT, "data", "site", "schedules");
type DiscGame = { eventId: number; eventName: string; division?: string; venue?: string; homeTeamId: number; awayTeamId: number; date: string };

let discTeams: Map<number, { names: string[]; events: number[] }> | null = null;
function discoveredTeams() {
  if (discTeams) return discTeams;
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(DISC, "teams.json"), "utf8"));
    discTeams = new Map((Array.isArray(raw) ? raw : Object.values(raw) as Array<{ teamId: number; names: string[]; events: number[] }>)
      .map((x: { teamId: number; names: string[]; events: number[] }) => [x.teamId, x]));
  } catch { discTeams = new Map(); }
  return discTeams;
}
const eventGames = new Map<number, DiscGame[]>();
function gamesOf(eventId: number): DiscGame[] {
  if (!eventGames.has(eventId)) {
    try {
      const games: DiscGame[] = JSON.parse(fs.readFileSync(path.join(DISC, "games", `${eventId}.json`), "utf8"));
      // eventName is kept on the first game only; one file = one event
      const name = games[0]?.eventName;
      if (name) for (const g of games) g.eventName ??= name;
      eventGames.set(eventId, games);
    }
    catch { eventGames.set(eventId, []); }
  }
  return eventGames.get(eventId)!;
}
const cleanField = (v: string) => v.trim().replace(/\s*[-–,#(].*$/, "").replace(/\s+(field|fld|pitch|turf)\s*\w*$/i, "").trim();

/** confirmed clubs by team id, for the shared-field hint */
const clubByGs = new WeakMap<DataSet, Map<number, string>>();

export function getTeamContext(extTeamId: number | undefined, confirmedClub: boolean): TeamContext | null {
  if (!extTeamId) return null;
  const info = discoveredTeams().get(extTeamId);
  if (!info) return null;
  const seasonStart = (() => { const d = new Date(); const y = d.getUTCMonth() >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; return `${y}-08-01`; })();

  const divisions = new Map<string, { event: string; division: string }>();
  const fields = new Map<string, number>();
  for (const ev of info.events) {
    for (const g of gamesOf(ev)) {
      if (g.homeTeamId !== extTeamId && g.awayTeamId !== extTeamId) continue;
      if (g.date >= seasonStart && g.division) divisions.set(`${tidyEventName(g.eventName)}|${g.division}`, { event: tidyEventName(g.eventName), division: g.division.replace(/^U\d{1,2}[BG]\s+/, "").trim() });
      if (g.homeTeamId === extTeamId && g.venue) { const f = cleanField(g.venue); if (f.length > 3 && !/\btbd\b/i.test(f)) fields.set(f, (fields.get(f) ?? 0) + 1); }
    }
  }
  const homeFields = [...fields].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([field, games]) => ({ field, games }));

  // Likely club: the confirmed club with the most home games at this team's main home fields
  let likelyClub: TeamContext["likelyClub"] = null;
  if (!confirmedClub && homeFields.length) {
    const data = getDataSet();
    let byGs = clubByGs.get(data);
    if (!byGs) { byGs = new Map(data.teams.filter((t) => t.clubVerified && t.extTeamId).map((t) => [t.extTeamId!, t.club])); clubByGs.set(data, byGs); }
    const want = new Set(homeFields.map((f) => f.field.toLowerCase()));
    const votes = new Map<string, { games: number; field: string }>();
    for (const ev of info.events) {
      for (const g of gamesOf(ev)) {
        if (!g.venue || g.homeTeamId === extTeamId) continue;
        const f = cleanField(g.venue);
        const club = want.has(f.toLowerCase()) ? byGs.get(g.homeTeamId) : undefined;
        if (!club) continue;
        const v = votes.get(club) ?? { games: 0, field: f };
        v.games++;
        votes.set(club, v);
      }
    }
    const best = [...votes].sort((a, b) => b[1].games - a[1].games)[0];
    if (best && best[1].games >= 3) likelyClub = { club: best[0], ...best[1] };
  }
  return { extTeamId, otherNames: info.names, divisions: [...divisions.values()], homeFields, likelyClub };
}
