/**
 * What the site shows (user decision 2026-12-17): California clubs, tournaments and showcases.
 *
 * This is a display filter only. Every game we collect is kept and still feeds the ratings;
 * the scope decides which teams are listed and ranked, which events, leagues, clubs and areas
 * appear, and which pages exist. To show more of the country, add its states here:
 *   teamStates   association codes whose teams are listed and ranked ("CAS", "CAN", "AZ", …)
 *   eventStates  states where events are played (data/site/event-states.json: "CA", "AZ", …)
 *
 * Teams from elsewhere that played in an in-scope event in the last 15 months are "visiting"
 * teams: they appear in the rankings at their rating, marked with their state, without a rank
 * number, so California places stay California's.
 *
 * homeStates (user decision 2026-12-17, "CA-first + visitors"): the states whose teams come to
 * California most. Their teams get a rank within their own state ("#12 in Arizona"), shown
 * wherever a visiting team appears, and the rankings page lists each of these states.
 */
import fs from "node:fs";
import path from "node:path";

export const SCOPE = {
  /** shown in headings: "California rankings" */
  name: "California",
  teamStates: ["CAS", "CAN"],
  eventStates: ["CA"],
  homeStates: ["AZ", "NV", "WA", "CO", "UT", "OR"],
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
export const inScopeEvent = (name: string | null | undefined): boolean => !!name && inScopeEventState(eventState(name));
