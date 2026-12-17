/**
 * Real-world numbers for the home page, all from data shipped with each refresh:
 *   - how the ratings did at recent tournaments (data/predictions/event-accuracy.json: every game
 *     predicted with ratings built only from games before the tournament started),
 *   - the Findings headline on how leagues overlap,
 *   - how few teams in a top league are tested against other leagues (the default home view).
 */
import { getAllEventAccuracy } from "./event-accuracy";
import { getAboutCharts, overlapShare } from "./about-charts";
import { getRankings } from "./data";
import { getProvenMarks } from "./proven";

export interface HomeHighlights {
  tournaments: { events: number; decided: number; favWon: number; from: string; to: string } | null;
  /** favorite's predicted chance (10-point bands, established teams) vs how often it won */
  calibration: Array<{ label: string; expected: number; won: number; n: number }>;
  overlap: ReturnType<typeof overlapShare>;
  proven: Array<{ program: string; teams: number; proven: number }>;
  /** teams listed in the rankings for Southern California (Cal South) */
  casTeams: number;
}

export function getHomeHighlights(view = { region: "CAS", ageGroup: "U16", gender: "Boys" }): HomeHighlights {
  const events = getAllEventAccuracy().filter((e) => e.overall.decided > 0);
  const tournaments = events.length ? {
    events: events.length,
    decided: events.reduce((s, e) => s + e.overall.decided, 0),
    favWon: events.reduce((s, e) => s + e.overall.favWon, 0),
    from: events.map((e) => e.start).sort()[0],
    to: events.map((e) => e.end).sort().at(-1)!,
  } : null;

  const bands = new Map<number, { n: number; exp: number; won: number }>();
  for (const e of events) for (const b of e.calibration) {
    const x = bands.get(b.from) ?? { n: 0, exp: 0, won: 0 };
    x.n += b.n; x.exp += b.expected * b.n; x.won += b.won * b.n;
    bands.set(b.from, x);
  }
  const calibration = [...bands].sort((a, b) => a[0] - b[0]).filter(([, x]) => x.n >= 30)
    .map(([from, x]) => ({ label: from >= 0.9 ? "90%+" : `${Math.round(from * 100)}–${Math.round(from * 100) + 10}%`, expected: x.exp / x.n, won: x.won / x.n, n: x.n }));

  const marks = getProvenMarks();
  const teams = getRankings({ ...view, limit: Number.MAX_SAFE_INTEGER });
  const byProgram = new Map<string, { teams: number; proven: number }>();
  for (const t of teams) {
    if (!t.program) continue;
    const x = byProgram.get(t.program) ?? { teams: 0, proven: 0 };
    x.teams++; if (marks.has(t.id)) x.proven++;
    byProgram.set(t.program, x);
  }
  const proven = [...byProgram].map(([program, x]) => ({ program, ...x })).filter((x) => x.teams >= 10)
    .sort((a, b) => b.proven / b.teams - a.proven / a.teams);

  const casTeams = getRankings({ region: "CAS", limit: Number.MAX_SAFE_INTEGER }).length;
  return { tournaments, calibration, overlap: overlapShare(getAboutCharts().socal), proven, casTeams };
}
