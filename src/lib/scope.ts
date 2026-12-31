/**
 * What the site shows (user decision 2026-12-17): California clubs, tournaments and showcases.
 *
 * This is a display filter only. Every game we collect is kept and still feeds the ratings;
 * the scope decides which teams are listed and ranked, which events, leagues, clubs and areas
 * appear, and which pages exist. To show more of the country, add its states here:
 *   teamStates   association codes whose teams are listed and ranked ("CAS", "CAN", "AZ", …)
 *   eventStates  states where events are played (data/site/event-states.json: "CA", "AZ", …)
 *   minTeamsElsewhere  an event played elsewhere is shown when at least this many listed California
 *                teams played in it (owner decision 2026-12-25)
 *   alsoShownEvents  events played elsewhere that are shown anyway, because so many California
 *                teams play in them (they don't make their other teams "visiting")
 *
 * Teams from elsewhere that played in an in-scope event in the last 15 months are "visiting"
 * teams: they appear in the rankings at their rating, marked with their state, without a rank
 * number, so California places stay California's.
 *
 * homeStates (user decision 2026-12-17, "CA-first + visitors"): the states whose teams come to
 * California most. Their teams get a rank within their own state ("#12 in Arizona"), shown
 * wherever a visiting team appears, and the rankings page lists each of these states. Idaho and New
 * Mexico joined on 2026-12-24 (their teams play here in ECNL, Girls Academy and DPL). States outside the
 * West aren't offered: we only hold their few teams that came here, not enough to rank a state.
 */
import fs from "node:fs";
import path from "node:path";

export const SCOPE = {
  /** shown in headings: "California rankings" */
  name: "California",
  /** in front of a rank: "CA #26", like "AZ #25" for a home state */
  code: "CA",
  teamStates: ["CAS", "CAN"],
  eventStates: ["CA"],
  minTeamsElsewhere: 4,
  alsoShownEvents: ["MLS NEXT Fest 2026", "MLS NEXT Cup Qualifier Utah Regional 2026", "ECNL Phoenix", "ECNL Phoenix - Fall", "ECNL RL Arizona", "ECNL Boys San Diego", "ECNL Girls San Diego", "2026 Generation adidas Cup U16"],
  /**
   * States outside California whose teams receive their own numbered state rankings (owner
   * decision 2026-12-31: empty until a state's full local leagues are collected). Keeping this
   * empty hides partial state ranks while keeping all out-of-state games and ratings active.
   * When a state is fully covered later, add its code here (e.g. "AZ") and rebuild data.
   */
  homeStates: [] as readonly string[],
} as const;

export const isHomeState = (state: string | null | undefined): boolean =>
  !!state && (SCOPE.homeStates as readonly string[]).includes(state);

export const inScopeState = (state: string | null | undefined): boolean =>
  !!state && (SCOPE.teamStates as readonly string[]).includes(state);

export const inScopeEventState = (state: string | null | undefined): boolean =>
  !!state && (SCOPE.eventStates as readonly string[]).includes(state);

let eventStates: { mtime: number; map: Map<string, string> } | null = null;

/** where an event was played ("CA", "AZ"…), or null when unknown */
export function eventState(name: string): string | null {
  const file = path.join(process.cwd(), "data", "site", "event-states.json");
  try {
    const mtime = fs.statSync(file).mtimeMs;
    if (!eventStates || eventStates.mtime !== mtime) {
      eventStates = { mtime, map: new Map(Object.entries(JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>)) };
    }
  } catch {
    return null;
  }
  return eventStates.map.get(name) ?? null;
}

/** whether an event was played inside the scope */
export const playedInScope = (name: string | null | undefined): boolean => !!name && inScopeEventState(eventState(name));

/** whether the site shows an event: played inside the scope, or one of the few shown anyway */
export const inScopeEvent = (name: string | null | undefined): boolean =>
  playedInScope(name) || (!!name && (SCOPE.alsoShownEvents as readonly string[]).includes(name));
