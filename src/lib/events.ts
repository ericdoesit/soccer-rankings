import fs from "fs";
import path from "path";
import { inScopeEventState, SCOPE } from "./scope";
import { scheduledGameCount } from "./scheduled-games";

/** data/upcoming-events.json, written by `npm run events:upcoming` (scripts/upcoming-events.ts). */
export interface UpcomingEvent {
  id: number; name: string; start: string; end: string | null; city: string | null; state: string;
  kind: string; lastEditionGames: number | null; predictions: boolean;
  /** listed California teams in its last edition: an event elsewhere is shown when there are enough (src/lib/scope.ts) */
  caTeams?: number;
  /** the organizer has not confirmed these dates yet: shown with a "Tentative" tag */
  datesTentative?: boolean;
  /** scheduled games collected for the event (data/site/upcoming-games.json), added by getUpcomingEvents */
  scheduled?: number;
  /** official event website, when known */
  url?: string;
}

export interface PredTeam {
  club: string; team: string; label: string; teamId: number | null; matchedName: string | null;
  match: "id" | "exact" | "club" | "none"; rating: number | null; assumedRating: number | null;
  record: string | null; rankInDivision: number | null;
  /** the team's registration id at this event (stable across snapshot rebuilds; teamId is not), filled in by --score */
  extTeamId?: number | null;
  winGroup?: number; expPoints?: number; group?: string | null; beatsAverage?: number;
  /** knockout brackets: chance to win each round (reach the next stage) */
  reach?: { qf: number; sf: number; final: number; title: number };
}
export interface PredMatch {
  a: PredTeam; b: PredTeam; win: number; draw: number; loss: number; margin: number;
  schedule: { match: string; date: string; time: string; field: string; home: string; round?: string } | null;
  /** actual goals after the event (a = this match's team a), filled in by --score */
  result?: { a: number; b: number } | null;
  /** the game is over and the chances already include it: show the score, not a graded prediction */
  hindsight?: boolean;
}
/** favorites grouped by how likely we made them win: did they win as often as predicted? */
export interface ScoreBucket { from: number; to: number; games: number; predicted: number; won: number; drew: number }
export interface EventScore {
  games: number; correct: number; logLoss: number | null; gradedAt?: string;
  favGames?: number; favWon?: number; draws?: number;
  buckets?: ScoreBucket[];
  /** games where both teams had a rating vs games with at least one "no data" team */
  rated?: { games: number; correct: number; favGames: number; favWon: number };
  noData?: { games: number; correct: number; favGames: number; favWon: number };
  /** favorites at 70%+ that lost, and how many of those involved a no-data team */
  bigUpsets?: { games: number; lost: number; lostNoData: number };
  upsets?: Array<{ division: string; group: string; fav: string; opp: string; chance: number; score: string; noData: boolean }>;
  /** championship outcome per SuperGroup: knockout final, or the round-robin winner */
  finals?: Array<{ division: string; group: string; kind: "final" | "group"; favorite: string; favChance: number;
    home?: string; away?: string; score?: string; winner: string | null; winnerChance: number | null; winnerRank: number | null }>;
  groups?: { played: number; favTopped: number; expected: number };
}
export interface KnockoutRow {
  match: string; round: string; date: string; time: string; field: string; home: string; away: string;
  likely: { home: string; away: string; chance: number } | null;
}
export interface PredGroup { name: string; kind: "round-robin" | "bracket"; teams: PredTeam[]; matches: PredMatch[]; knockout?: KnockoutRow[] }
export interface Prediction {
  event: { id: number; name: string; fullName?: string; league?: string; gender?: string; start?: string; end?: string;
    venue?: string; city?: string; state?: string; format?: string };
  generatedAt: string; ratingsFrom: string; model: string;
  teams: { total: number; rated: number };
  divisions: Array<{ division: string; teams: number; groups: PredGroup[]; ranking: PredTeam[] }>;
  /** graded against the frozen pre-event predictions, games paired by match number */
  score?: EventScore;
}

const DATA = path.join(process.cwd(), "data");
const readJson = <T>(f: string): T | null => {
  try { return JSON.parse(fs.readFileSync(f, "utf8")) as T; } catch { return null; }
};

export function getUpcomingEvents(): { generatedAt: string | null; until: string | null; events: UpcomingEvent[] } {
  const j = readJson<{ generatedAt: string; until: string; events: UpcomingEvent[] }>(path.join(DATA, "upcoming-events.json"));
  // events played inside the site's scope or that our teams travel to (src/lib/scope.ts); `scheduled` counts the games we have for the event
  return { generatedAt: j?.generatedAt ?? null, until: j?.until ?? null,
    events: (j?.events ?? []).filter((e) => inScopeEventState(e.state) || (e.caTeams ?? 0) >= SCOPE.minTeamsElsewhere).map((e) => ({ ...e, scheduled: scheduledGameCount(e.name) })) };
}

/** events with an event page: predictions (data/predictions/<id>.json) or a collected schedule */
export const hasEventPage = (e: UpcomingEvent): boolean => e.predictions || (e.scheduled ?? 0) > 0;

export function getPrediction(id: number): Prediction | null {
  if (!Number.isInteger(id)) return null;
  return readJson<Prediction>(path.join(DATA, "predictions", `${id}.json`));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Nov 19–22, 2026", "Nov 27 – Dec 1, 2026" */
const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
export function formatDates(start?: string | null, end?: string | null, lang: "en" | "es" = "en"): string {
  if (!start) return "";
  const [y, m, d] = start.split("-").map(Number);
  if (lang === "es") {
    const M = MONTHS_ES;
    if (!end || end === start) return `${d} ${M[m - 1]} ${y}`;
    const [y2, m2, d2] = end.split("-").map(Number);
    if (y2 !== y) return `${d} ${M[m - 1]} ${y} – ${d2} ${M[m2 - 1]} ${y2}`;
    if (m2 !== m) return `${d} ${M[m - 1]} – ${d2} ${M[m2 - 1]} ${y}`;
    return `${d}–${d2} ${M[m - 1]} ${y}`;
  }
  if (!end || end === start) return `${MONTHS[m - 1]} ${d}, ${y}`;
  const [y2, m2, d2] = end.split("-").map(Number);
  if (y2 !== y) return `${MONTHS[m - 1]} ${d}, ${y} – ${MONTHS[m2 - 1]} ${d2}, ${y2}`;
  if (m2 !== m) return `${MONTHS[m - 1]} ${d} – ${MONTHS[m2 - 1]} ${d2}, ${y}`;
  return `${MONTHS[m - 1]} ${d}–${d2}, ${y}`;
}
export const monthLabel = (date: string, lang: "en" | "es" = "en") => {
  const [y, m] = date.split("-").map(Number);
  if (lang === "es") return `${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1]} de ${y}`;
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`;
};
