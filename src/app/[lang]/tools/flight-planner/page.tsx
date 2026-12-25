"use client";

import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Arrow } from "@/components/marks";
import { useT } from "@/components/locale-provider";
import type { T } from "@/lib/i18n";

/**
 * Flight Planner (src/lib/flight-planner.ts): paste a tournament's teams, confirm each match, then
 * split them into flights of similar strength across leagues or within one league. Each flight gets
 * a youth-tournament bracket (seeded groups, crossovers, a final) with every game predicted, and
 * teams that don't fit their flight are flagged.
 */
interface Candidate { id: number; name: string; club: string; state: string; rating: number; games: number; league: string | null; listed: boolean; match: number }
interface Row { input: string; candidates: Candidate[] }
interface Level { league: string; median: number; teams: number }
interface PlanTeam { key: string; name: string; rating: number; league: string | null; id?: number }
interface Game { a: string; b: string; stage: string; margin: number; outcome: { win: number; draw: number; loss: number } }
interface Flag { name: string; direction: "up" | "down"; note: string }
interface Flight {
  name: string; teams: PlanTeam[]; avg: number; spread: number; level: string | null; close: number; mismatches: number;
  format: string; groups: Array<{ name: string; teams: PlanTeam[] }>; games: Game[]; final: Game | null; flags: Flag[];
}

const AGES = ["U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19"];
const ageItems = (t: T) => [{ value: "", label: t("Age: from names") }, ...AGES.map((a) => ({ value: a, label: a }))];
const genderItems = (t: T) => [{ value: "", label: t("Gender: from names") }, { value: "Boys", label: t("Boys") }, { value: "Girls", label: t("Girls") }];
const sizeItems = (t: T) => [4, 5, 6, 8].map((n) => ({ value: String(n), label: t("{n} teams per flight", { n }) }));
const modeItems = (t: T) => [{ value: "mixed", label: t("Mixed leagues") }, { value: "league", label: t("Within each league") }];

/** the planner's own English text (flight names, formats, flags), in the page's language */
function plannerText(s: string, t: T): string {
  if (s.includes(" · ")) return s.split(" · ").map((x) => plannerText(x, t)).join(" · ");
  let m = s.match(/^Flight (\d+)$/);
  if (m) return t("Flight {n}", { n: m[1] });
  m = s.match(/^Two seeded groups of (\d+)(?: and (\d+))?, group winners meet in the final$/);
  if (m) return m[2] ? t("Two seeded groups of {a} and {b}, group winners meet in the final", { a: m[1], b: m[2] }) : t("Two seeded groups of {a}, group winners meet in the final", { a: m[1] });
  m = s.match(/^Round robin, (\d+) games each, top 2 meet in the final$/);
  if (m) return t("Round robin, {n} games each, top 2 meet in the final", { n: m[1] });
  m = s.match(/^(favored|underdog) by 85%\+ in (\d+) of (\d+) games: (.+)$/);
  if (m) return t(`${m[1]} by 85%+ in {a} of {b} games:`, { a: m[2], b: m[3] }) + " " + t(m[4]);
  return t(s);
}

const SAMPLE = `ALBION SC San Diego B2014 Academy
LA Galaxy B2014
Beach Futbol Club B2014
LA City United B2014
Legends FC B2014
Oxnard FC Los Toros B2014
Strikers FC B2014
Pateadores B2014`;

/** choice per row: a candidate id, or "level:<league>" (unmatched team placed at a league's median) */
type Choice = string;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** "LA Galaxy over Strikers FC by 0.6 · 55% win · 20% draw" */
function GameLine({ g, strong }: { g: Game; strong?: boolean }) {
  const t = useT();
  const fav = g.margin >= 0;
  const p = fav ? g.outcome.win : g.outcome.loss;
  return (
    <li className={`flex gap-2 ${p >= 0.85 ? "text-amber-600" : ""} ${strong ? "font-medium text-foreground" : ""}`}>
      <span className="min-w-0 flex-1 truncate">{fav ? g.a : g.b} {t("over")} {fav ? g.b : g.a}</span>
      <span className="shrink-0 tabular-nums">{t("by {g} · {w} win · {d} draw", { g: Math.abs(g.margin).toFixed(1), w: pct(p), d: pct(g.outcome.draw) })}</span>
    </li>
  );
}

export default function FlightPlannerPage() {
  const t = useT();
  const AGE_ITEMS = ageItems(t), GENDER_ITEMS = genderItems(t), SIZE_ITEMS = sizeItems(t), MODE_ITEMS = modeItems(t);
  const [text, setText] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [match, setMatch] = useState<{ ageGroup: string; gender: string; rows: Row[]; levels: Level[] } | null>(null);
  const [choice, setChoice] = useState<Choice[]>([]);
  const [size, setSize] = useState("4");
  const [mode, setMode] = useState<"mixed" | "league">("mixed");
  const [onlyLeague, setOnlyLeague] = useState("");
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function runMatch() {
    setBusy(true); setError(""); setFlights(null);
    try {
      const res = await fetch("/api/flight-planner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "match", teamList: text, ageGroup: age, gender }) });
      const d = await res.json();
      if (!res.ok) throw new Error(t(d.error || "Matching failed"));
      setMatch(d);
      setChoice(d.rows.map((r: Row) => (r.candidates[0] ? String(r.candidates[0].id) : `level:${d.levels[Math.floor(d.levels.length / 2)]?.league ?? ""}`)));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  // the confirmed teams, as the planner sees them
  const teams: PlanTeam[] = useMemo(() => {
    if (!match) return [];
    return match.rows.map((r, i): PlanTeam | null => {
      const c = choice[i] ?? "";
      if (c === "skip") return null;
      if (c.startsWith("level:")) {
        const lv = match.levels.find((l) => l.league === c.slice(6));
        return lv ? { key: `row${i}`, name: r.input, rating: lv.median, league: lv.league } : null;
      }
      const cand = r.candidates.find((x) => String(x.id) === c);
      return cand ? { key: `row${i}`, name: cand.name, rating: cand.rating, league: cand.league, id: cand.id } : null;
    }).filter((t): t is PlanTeam => !!t && (!onlyLeague || t.league === onlyLeague));
  }, [match, choice, onlyLeague]);
  const leaguesHere = useMemo(() => [...new Set(teams.map((t) => t.league).filter(Boolean))] as string[], [teams]);

  useEffect(() => {
    if (!match || teams.length < 2) return;
    let live = true;
    const timer = setTimeout(async () => {
      const res = await fetch("/api/flight-planner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "plan", teams, size: Number(size), mode, ageGroup: match.ageGroup, gender: match.gender }) });
      const d = await res.json();
      if (live) { if (res.ok) setFlights(d.flights); else setError(t(d.error)); }
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [teams, size, mode, match, t]);

  function exportCsv() {
    if (!flights) return;
    const rows = [[t("Flight"), t("Group"), t("Seed"), t("Team"), t("Rating"), t("League")], ...flights.flatMap((f) => f.teams.map((tm, i) => [plannerText(f.name, t), plannerText(f.groups.find((g) => g.teams.some((x) => x.key === tm.key))?.name ?? "", t), String(i + 1), tm.name, tm.rating.toFixed(2), tm.league ?? ""]))];
    const blob = new Blob([rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "flights.csv"; a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title={t("Flight planner")}
        tail={t("seed a tournament.")}
        intro={<>{t("Paste a tournament's teams, confirm each match, and split them into flights of similar strength: Premier, Gold, Silver and so on.")}</>}
        more={<p>{t("Each flight gets a seeded bracket that builds to a final, every game is predicted from the ratings, and teams that don't fit their flight are flagged.")}</p>}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="heading-sm">1. {t("Teams")}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} placeholder={t("One team per line, e.g.") + "\n" + SAMPLE}
              className="w-full rounded-lg border border-border bg-background p-3 font-mono text-xs" />
            <div className="flex flex-wrap gap-2">
              <Select items={AGE_ITEMS} value={age} onValueChange={(v) => setAge(v ?? "")}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>{AGE_ITEMS.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
              </Select>
              <Select items={GENDER_ITEMS} value={gender} onValueChange={(v) => setGender(v ?? "")}>
                <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
                <SelectContent>{GENDER_ITEMS.map((g) => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button onClick={runMatch} disabled={busy}>{busy ? t("Matching…") : t("Match teams")}</Button>
              <Button variant="outline" onClick={() => setText(SAMPLE)}>{t("Sample")}</Button>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <p className="text-xs text-muted-foreground">
              {t("Age and gender come from names like B2014, BU13 or B14 when you leave them blank. Matching uses every team of that age with at least 4 rated games, listed or not.")}
            </p>
          </CardContent>
        </Card>

        {match && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="heading-sm">2. {t("Confirm matches")} · {match.ageGroup} {t(match.gender)}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="keep-align w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2"><ColumnHeading label={t("Pasted")} tip={t(TIP.pasted)} /></th>
                      <th className="px-4 py-2"><ColumnHeading label={t("Team")} tip={t(TIP.matched)} /></th>
                      <th className="px-4 py-2 text-right"><ColumnHeading label={t("Rating")} tip={t(TIP.rating)} /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.rows.map((r, i) => {
                      const c = choice[i] ?? "";
                      const cand = r.candidates.find((x) => String(x.id) === c);
                      const lv = c.startsWith("level:") ? match.levels.find((l) => l.league === c.slice(6)) : null;
                      const items = [
                        ...r.candidates.map((x) => ({ value: String(x.id), label: `${x.name} · ${x.league ?? x.state} · ${t("{n} games", { n: x.games })}` })),
                        ...match.levels.map((l) => ({ value: `level:${l.league}`, label: t("Not found: place at {l} level ({m})", { l: l.league, m: l.median.toFixed(1) }) })),
                        { value: "skip", label: t("Leave out") },
                      ];
                      return (
                        <tr key={i} className="border-b border-border/50 align-top">
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.input}</td>
                          <td className="px-4 py-2">
                            <Select items={items} value={c} onValueChange={(v) => v !== null && setChoice((p) => p.map((x, j) => (j === i ? v : x)))}>
                              <SelectTrigger className={`w-full max-w-[420px] ${!r.candidates.length ? "border-amber-500" : ""}`}><SelectValue /></SelectTrigger>
                              <SelectContent>{items.map((it) => <SelectItem key={it.value} value={it.value}>{it.label}</SelectItem>)}</SelectContent>
                            </Select>
                            {cand && <Link href={`/team/${cand.id}`} target="_blank" className="mt-1 inline-block text-xs text-muted-foreground hover:text-primary">{cand.club} · {cand.listed ? t("listed") : t("rated, not listed")} →</Link>}
                            {!r.candidates.length && <p className="mt-1 text-xs text-amber-600">{t("No match found: choose a level or leave it out.")}</p>}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{(cand?.rating ?? lv?.median)?.toFixed(2) ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {match && (
        <div className="mt-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="heading-sm mr-2">3. {t("Flights")}</span>
            <Select items={MODE_ITEMS} value={mode} onValueChange={(v) => v && setMode(v as "mixed" | "league")}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>{MODE_ITEMS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select items={[{ value: "", label: t("All leagues") }, ...leaguesHere.map((l) => ({ value: l, label: t("Only {l}", { l }) }))]} value={onlyLeague} onValueChange={(v) => setOnlyLeague(v ?? "")}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("All leagues")}</SelectItem>
                {leaguesHere.map((l) => <SelectItem key={l} value={l}>{t("Only {l}", { l })}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select items={SIZE_ITEMS} value={size} onValueChange={(v) => v && setSize(v)}>
              <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
              <SelectContent>{SIZE_ITEMS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            {flights && <Button variant="outline" onClick={exportCsv}>{t("Export CSV")}</Button>}
          </div>

          {flights && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {flights.map((f) => (
                <Card key={f.name}>
                  <CardHeader className="pb-2">
                    <CardTitle className="heading-sm">{plannerText(f.name, t)}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {t("avg {a}", { a: f.avg.toFixed(1) })}{f.level ? ` · ${t("about {l} level", { l: f.level })}` : ""} · {t("spread {s} goals", { s: f.spread.toFixed(1) })} ·{" "}
                      {t("{p}% of games within a goal", { p: f.close })}{f.mismatches ? ` · ${t("{n} lopsided", { n: f.mismatches })}` : ""}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs font-medium text-foreground">{plannerText(f.format, t)}</p>
                    <div className={f.groups.length > 1 ? "grid gap-3 sm:grid-cols-2" : ""}>
                      {f.groups.map((grp) => (
                        <div key={grp.name || "all"}>
                          {grp.name && <p className="mb-1 text-xs font-medium text-muted-foreground">{plannerText(grp.name, t)}</p>}
                          <ol className="space-y-1 text-sm">
                            {grp.teams.map((tm) => {
                              const seed = f.teams.findIndex((x) => x.key === tm.key) + 1;
                              const flag = f.flags.find((x) => x.name === tm.name);
                              return (
                                <li key={tm.key} className="flex items-baseline gap-2">
                                  <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">{seed}</span>
                                  {tm.id ? <Link href={`/team/${tm.id}`} className="min-w-0 flex-1 truncate hover:text-primary">{tm.name}</Link> : <span className="min-w-0 flex-1 truncate italic">{tm.name}</span>}
                                  {flag && <span className="shrink-0 text-xs text-amber-600" title={plannerText(flag.note, t)}><Arrow down={flag.direction !== "up"} label={t(flag.direction === "up" ? "move up" : "move down")} /></span>}
                                  {f.groups.length === 1 && <span className="shrink-0 text-xs text-muted-foreground">{tm.league ?? ""}</span>}
                                  <span className="w-10 shrink-0 text-right tabular-nums">{tm.rating.toFixed(1)}</span>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      ))}
                    </div>
                    {f.final && (
                      <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs">
                        <p className="mb-1 text-muted-foreground">{t("Likely final")}</p>
                        <ul><GameLine g={f.final} strong /></ul>
                      </div>
                    )}
                    {f.flags.length > 0 && (
                      <ul className="space-y-0.5 text-xs text-amber-600">
                        {f.flags.map((x) => <li key={x.name}><Arrow down={x.direction !== "up"} label={t(x.direction === "up" ? "move up" : "move down")} /> {x.name}: {plannerText(x.note, t)}</li>)}
                      </ul>
                    )}
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground">{t("{n} predicted group games", { n: f.games.length })}</summary>
                      {[...new Set(f.games.map((g) => g.stage))].map((stage) => (
                        <div key={stage} className="mt-2">
                          {f.groups.length > 1 && <p className="mb-1 text-muted-foreground">{plannerText(stage, t)}</p>}
                          <ul className="space-y-1">
                            {f.games.filter((g) => g.stage === stage).map((g, j) => <GameLine key={j} g={g} />)}
                          </ul>
                        </div>
                      ))}
                    </details>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            {t("Flights are cut from a ladder of ratings, strongest first, so sizes differ by at most one team. Brackets follow common youth-tournament formats: 4 teams play a round robin and the top 2 meet in the final; 5 play a round robin and 1st place wins; 6 split into two seeded groups of 3 with one crossover game each; 8 split into two seeded groups of 4. Seeding keeps the top two teams apart until the final. The likely final is the teams with the most expected points from their group games. “Within a goal” counts games whose predicted margin is one goal or less; “lopsided” ones have a favorite who wins 85% of the time or more, and a team on the wrong end of most of its games is flagged with an arrow: up if it should move up, down if it should move down. Teams placed at a league's level use that league's median rating for this age group. Each tournament sets its own points and tiebreak rules.")}
          </p>
        </div>
      )}
    </div>
  );
}
