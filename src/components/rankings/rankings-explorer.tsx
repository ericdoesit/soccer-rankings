"use client";

import { ColumnHeading } from "@/components/column-heading";
import { CLUB_NOTE } from "@/lib/club-note";
import { TIP } from "@/lib/heading-tips";
import { useState, useEffect } from "react";
import { Arrow, Check } from "@/components/marks";
import Link from "next/link";
import { phoneName } from "@/components/rankings/team-name-cell";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LeagueStrength } from "@/components/rankings/league-strength";
import { chip } from "@/lib/ui-classes";
import { useLocale, useT } from "@/components/locale-provider";

/**
 * The rankings table with its filters: the /rankings page and the home page (which opens on one
 * age group, gender, region and league so visitors see what they can filter).
 * "Proven only" keeps teams with 8+ games in the last 15 months against other leagues
 * (src/lib/data.ts getProvenRankings); proven teams carry a mark beside their name.
 */
/** local leagues, as in the Leagues menu: the filter keeps teams that play in the league this season ("league:<slug>") */
export const LOCAL_LEAGUES = [
  { value: "league:socal-soccer-league", label: "SoCal Soccer League" },
  { value: "league:norcal-premier", label: "NorCal Premier" },
  { value: "league:coast-soccer-league", label: "Coast Soccer League (CSL)" },
];
/** the names the Leagues menu uses */
const PROGRAM_LABELS: Record<string, string> = { GA: "Girls Academy", EA: "Elite Academy", EA2: "Elite Academy 2", N1: "National 1 (N1)" };
export const programLabel = (p: string) => PROGRAM_LABELS[p] ?? p;
export const PROGRAMS = ["MLS NEXT", "ECNL", "ECNL RL", "Pre-ECNL", "GA", "GA Aspire", "DPL", "EA", "EA2", "USL Academy", "N1", "NPL"];
export const PROVEN_MIN_CROSS = 8;

type Rec = { w: number; d: number; l: number };
interface RankedTeam {
  id: number;
  name: string;
  club: string;
  clubVerified?: boolean;
  clubLikely?: boolean;
  state: string;
  ageGroup: string;
  gender: string;
  score: number;
  rank: number;
  previousRank: number | null;
  /** visiting team's state ("AZ"): listed by rating, without a rank number */
  visiting?: string;
  homeRank?: number;
  rankRange?: [number, number] | null;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  program?: string;
  proven: { cross: Rec; range: [number, number] | null } | null;
}

/** no source names this team under the club: marked with an asterisk */
const clubUnsure = (team: RankedTeam) => !team.clubVerified || !!team.clubLikely;

/** Places the rankings filter offers: the site's scope (src/lib/scope.ts) and its areas. */
export const REGIONS = [
  { value: "National", label: "All teams" },
  // California and the home states in one numbered list
  { value: "West", label: "Western states" },
  { value: "CAS", label: "Southern California" },
  { value: "CAN", label: "Northern California" },
  // states whose teams play California events most (scope.homeStates): each has its own ranking
  { value: "AZ", label: "Arizona" }, { value: "NV", label: "Nevada" }, { value: "WA", label: "Washington" },
  { value: "CO", label: "Colorado" }, { value: "UT", label: "Utah" }, { value: "OR", label: "Oregon" },
  { value: "ID", label: "Idaho" }, { value: "NM", label: "New Mexico" },
];

export interface RankingsFilters {
  region: string;
  ageGroup: string;
  gender: string;
  program: string;
  proven: boolean;
}
export const DEFAULT_FILTERS: RankingsFilters = { region: "National", ageGroup: "U14", gender: "Boys", program: "All", proven: false };

function ProvenMark({ p }: { p: NonNullable<RankedTeam["proven"]> }) {
  const t = useT();
  const tip = t("Proven: {r} (WLD) against teams from other leagues in the last 15 months", { r: `${p.cross.w}-${p.cross.l}-${p.cross.d}` }) +
    (p.range ? t("; likely rating {a}–{b}", { a: p.range[0].toFixed(1), b: p.range[1].toFixed(1) }) : "");
  return <span className="proven-tag" title={tip} aria-label={tip}><Check /> {t("Proven")}</span>;
}

export function ProvenExplainer({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p className={`text-xs leading-relaxed text-muted-foreground ${className}`}>
      <span className="proven-tag mr-1.5 align-middle"><Check /> {t("Proven")}</span>
      {t("teams have played {n}+ games in the last 15 months against teams from other leagues. Games inside a league only put its teams in order; games between leagues show how strong a team really is. When you compare teams from different leagues, trust proven ratings most.", { n: PROVEN_MIN_CROSS })}{" "}
      <Link href="/findings" className="font-medium text-foreground underline underline-offset-2">{t("Why this matters")}</Link>
    </p>
  );
}

const stateLabel = (s: string) => (s === "CAN" ? "NorCal" : s === "CAS" ? "SoCal" : s);
const stateTitle = (s: string) => (s === "CAN" ? "Northern California" : s === "CAS" ? "Southern California" : s);

export function RankingsExplorer({
  filters: f,
  setFilters,
  pageSize = 100,
  showLeagueStrength = true,
  footer,
}: {
  filters: RankingsFilters;
  setFilters: (next: RankingsFilters) => void;
  pageSize?: number;
  showLeagueStrength?: boolean;
  /** extra content in the table's footer bar (the home page links to the full rankings) */
  footer?: React.ReactNode;
}) {
  const t = useT();
  const lang = useLocale();
  const { region, ageGroup, gender, program, proven } = f;
  const set = <K extends keyof RankingsFilters>(k: K) => (v: RankingsFilters[K] | null) => { if (v !== null) setFilters({ ...f, [k]: v }); };
  const setRegion = set("region"), setAgeGroup = set("ageGroup"), setGender = set("gender"), setProgram = set("program");
  const [search, setSearch] = useState("");
  const [teams, setTeams] = useState<RankedTeam[]>([]);
  // the page number belongs to one set of filters: changing a filter starts again at page 1
  const filterKey = JSON.stringify([region, ageGroup, gender, program, proven, search]);
  const [paged, setPaged] = useState({ key: filterKey, page: 0 });
  const page = paged.key === filterKey ? paged.page : 0;
  const setPage = (fn: (p: number) => number) => setPaged({ key: filterKey, page: fn(page) });
  const [loadedUrl, setLoadedUrl] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [elsewhere, setElsewhere] = useState<{ query: string; rows: RankedTeam[]; total: number }>({ query: "", rows: [], total: 0 });
  const [sortBy, setSortBy] = useState<string>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const PAGE_SIZE = pageSize;

  function handleSort(column: string) {
    if (sortBy === column) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir(column === "name" || column === "club" || column === "state" ? "asc" : "desc");
    }
  }

  // rank order is the server's: visiting teams sit at their rating but carry rank 0
  const place = new Map(teams.map((x, i) => [x.id, i]));
  const byPlace = (a: (typeof teams)[number], b: (typeof teams)[number]) => place.get(a.id)! - place.get(b.id)!;
  const sortedTeams = [...teams].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "rank": cmp = byPlace(a, b); break;
      case "name": cmp = a.name.localeCompare(b.name); break;
      case "club": cmp = a.club.localeCompare(b.club); break;
      case "state": cmp = a.state.localeCompare(b.state); break;
      case "score": cmp = a.score - b.score; break;
      case "record": cmp = a.wins - b.wins; break;
      case "gp": cmp = a.gamesPlayed - b.gamesPlayed; break;
      default: cmp = byPlace(a, b);
    }
    return sortDir === "asc" ? cmp : -cmp;
  });

  // only offer states and regions that have listed teams
  const [coverage, setCoverage] = useState<{ states: Record<string, number>; regions: Record<string, number>; homeStates?: string[] } | null>(null);
  useEffect(() => {
    fetch("/api/rankings?coverage=1")
      .then((r) => r.json())
      .then(setCoverage)
      .catch(() => {});
  }, []);
  const homeStates = coverage?.homeStates ?? [];
  const places = REGIONS.map((r) => ({ ...r, label: t(r.label) })).filter((r) => {
    if (r.value === "National" || r.value === "CAS" || r.value === "CAN" || r.value === region) return true;
    if (r.value === "West") return homeStates.length > 0;
    return homeStates.includes(r.value) && (coverage?.states[r.value] ?? 0) > 0;
  });
  // Labels for the closed menus: without items the trigger shows the raw value ("All")
  const ageItems = [...["U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19"].map((a) => ({ value: a, label: a })), { value: "U20", label: "U20 (USL Academy)" }];
  const genderItems = [{ value: "Boys", label: t("Boys") }, { value: "Girls", label: t("Girls") }];
  const programItems = [{ value: "All", label: t("All leagues") }, ...LOCAL_LEAGUES, ...PROGRAMS.map((p) => ({ value: p, label: programLabel(p) }))];


  const params = new URLSearchParams();
  if (region !== "National") params.set("region", region);
  params.set("ageGroup", ageGroup);
  params.set("gender", gender);
  if (program !== "All") params.set("program", program);
  if (proven) params.set("proven", "1");
  if (search) params.set("search", search);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(page * PAGE_SIZE));
  const url = `/api/rankings?${params}`;
  const loading = loadedUrl !== url;

  useEffect(() => {
    let live = true;
    fetch(url)
      .then(async (res) => {
        const data = await res.json();
        if (!live) return;
        setTeams(data);
        setTotalCount(Number(res.headers.get("X-Total-Count") ?? data.length));
        setLoadedUrl(url);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [url]);

  // When a parent searches by name and the active filters hide their team, look across all ages,
  // genders, regions and leagues so they never hit a dead end.
  const trimmedSearch = search.trim();
  const hasNarrowFilters = region !== "National" || program !== "All" || proven;
  const shouldSearchElsewhere = !loading && teams.length === 0 && trimmedSearch.length >= 2;
  useEffect(() => {
    if (!shouldSearchElsewhere) return;
    let live = true;
    const sp = new URLSearchParams({ search: trimmedSearch, limit: "6", offset: "0" });
    fetch(`/api/rankings?${sp}`)
      .then(async (res) => {
        const rows = await res.json();
        if (!live) return;
        setElsewhere({ query: trimmedSearch, rows, total: Number(res.headers.get("X-Total-Count") ?? rows.length) });
      })
      .catch(() => {});
    return () => { live = false; };
  }, [shouldSearchElsewhere, trimmedSearch]);
  const elsewhereRows = shouldSearchElsewhere && elsewhere.query === trimmedSearch ? elsewhere.rows : [];
  const elsewhereTotal = shouldSearchElsewhere && elsewhere.query === trimmedSearch ? elsewhere.total : 0;

  return (
    <>
      {/* Filters */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <Select items={places} value={region} onValueChange={(v) => v !== null && setRegion(v)}>
          <SelectTrigger className="w-full whitespace-nowrap sm:w-auto sm:min-w-[160px]">
            <SelectValue placeholder={t("Region")} />
          </SelectTrigger>
          <SelectContent>
            {places.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select items={ageItems} value={ageGroup} onValueChange={(v) => v !== null && setAgeGroup(v)}>
          <SelectTrigger className="w-full sm:w-[120px]">
            <SelectValue placeholder={t("Age")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="U8">U8</SelectItem>
            <SelectItem value="U9">U9</SelectItem>
            <SelectItem value="U10">U10</SelectItem>
            <SelectItem value="U11">U11</SelectItem>
            <SelectItem value="U12">U12</SelectItem>
            <SelectItem value="U13">U13</SelectItem>
            <SelectItem value="U14">U14</SelectItem>
            <SelectItem value="U15">U15</SelectItem>
            <SelectItem value="U16">U16</SelectItem>
            <SelectItem value="U17">U17</SelectItem>
            <SelectItem value="U18">U18</SelectItem>
            <SelectItem value="U19">U19</SelectItem>
            <SelectItem value="U20">U20 (USL Academy)</SelectItem>
          </SelectContent>
        </Select>

        <Select items={genderItems} value={gender} onValueChange={(v) => v !== null && setGender(v)}>
          <SelectTrigger className="w-full whitespace-nowrap sm:w-auto sm:min-w-[150px]">
            <SelectValue placeholder={t("Gender")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Boys">{t("Boys")}</SelectItem>
            <SelectItem value="Girls">{t("Girls")}</SelectItem>
          </SelectContent>
        </Select>

        <Select items={programItems} value={program} onValueChange={(v) => v !== null && setProgram(v)}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder={t("League")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">{t("All leagues")}</SelectItem>
            <SelectGroup>
              <SelectLabel>{t("Local leagues")}</SelectLabel>
              {LOCAL_LEAGUES.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>{t("Leagues")}</SelectLabel>
              {PROGRAMS.map((p) => <SelectItem key={p} value={p}>{programLabel(p)}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>


        <button type="button" onClick={() => setFilters({ ...f, proven: !proven })} aria-pressed={proven}
          className={`${chip(proven)} col-span-2 h-9 justify-center px-4 text-sm sm:col-span-1`}>
          {proven && <Check className="mr-1.5" />}{t("Proven only")}
        </button>

        <Input
          placeholder={t("Search teams")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="col-span-2 w-full sm:w-auto sm:min-w-[160px] sm:flex-1"
        />
      </div>

      <ProvenExplainer className="mb-8 max-w-5xl" />

      {showLeagueStrength && (
        <LeagueStrength ageGroup={ageGroup} gender={gender} onPick={(p) => setProgram(p)} />
      )}

      {/* Table */}
      <Card className="gap-0 pb-0">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-sm" data-no-sort>
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  {[
                    { key: "rank", tip: TIP.placeRanking, label: "#", className: "w-11 sm:w-20", align: "" },
                    { key: "name", tip: TIP.team, label: t("Team"), className: "", align: "" },
                    { key: "club", tip: TIP.club, label: t("Club"), className: "hidden md:table-cell w-56", align: "" },
                    { key: "state", tip: TIP.state, label: t("State"), className: "hidden sm:table-cell w-20", align: "" },
                    // "Calificación" needs a wider column
                    { key: "score", tip: TIP.rating, label: t("Rating"), className: lang === "es" ? "w-[6.5rem]" : "w-14 sm:w-20", align: "text-right" },
                    { key: "record", tip: TIP.wldRating, label: t("WLD"), className: "hidden sm:table-cell w-28", align: "text-center" },
                    { key: "gp", tip: TIP.gp, label: t("GP"), className: "hidden md:table-cell w-16", align: "text-center" },
                  ].map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 ${col.className} ${col.align} ${col.key ? "cursor-pointer hover:text-foreground select-none transition-colors" : ""}`}
                      onClick={() => col.key && handleSort(col.key)}
                    >
                      <ColumnHeading label={col.label} tip={t(col.tip)} />
                      {sortBy === col.key && (
                        <Arrow down={sortDir === "desc"} className="ml-1" />
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 10 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td colSpan={7} className="px-4 py-3">
                        <div className="h-4 w-full animate-pulse rounded bg-muted" />
                      </td>
                    </tr>
                  ))
                ) : teams.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center">
                      <p className="text-muted-foreground">
                        {elsewhereRows.length > 0
                          ? t("No exact match in these filters — see matches below.")
                          : t("No teams found matching your filters.")}
                      </p>
                      {(hasNarrowFilters || trimmedSearch.length > 0) && (
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                          {hasNarrowFilters && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setFilters({ ...f, region: "National", program: "All", proven: false })}
                            >
                              {t("Clear filters")}
                            </Button>
                          )}
                          {trimmedSearch.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSearch("")}
                            >
                              {t("Clear search")}
                            </Button>
                          )}
                        </div>
                      )}
                      {elsewhereRows.length > 0 && (
                        <div className="mx-auto mt-6 max-w-xl rounded-lg border border-border bg-muted/30 p-4 text-left">
                          <p className="text-xs font-medium text-muted-foreground">
                            {t("Found in other ages, genders or leagues ({n}):", { n: elsewhereTotal })}
                          </p>
                          <ul className="mt-2 divide-y divide-border/60">
                            {elsewhereRows.map((team) => (
                              <li key={team.id} className="flex items-center justify-between gap-3 py-2">
                                <div className="min-w-0">
                                  <Link href={`/team/${team.id}`} className="block truncate font-medium text-foreground hover:text-primary hover:underline">
                                    {team.name}
                                  </Link>
                                  <p className="text-xs text-muted-foreground">
                                    {team.ageGroup} {t(team.gender)} · {stateLabel(team.state)}{team.program ? ` · ${team.program}` : ""} · {team.wins}-{team.losses}-{team.draws}
                                  </p>
                                </div>
                                <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                                  {team.score?.toFixed(1) ?? "—"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  sortedTeams.map((team) => (
                    <tr
                      key={team.id}
                      className="border-b border-border/50 hover:bg-muted/50 transition-colors"
                    >
                      <td className="rank-num px-4 py-2.5">
                        {team.visiting
                          ? <span className="league-tag whitespace-nowrap" title={t(team.homeRank
                              ? "Visiting team from {s}: played in California events. Shown at its rating, without a California rank; the number is its rank in {s}."
                              : "Visiting team from {s}: played in California events. Shown at its rating, without a California rank.", { s: team.visiting })}>
                              {team.visiting}{team.homeRank ? ` #${team.homeRank}` : ""}
                            </span>
                          : team.rank}
                        {team.rankRange && team.rankRange[0] !== team.rankRange[1] && (
                          <span className="block whitespace-nowrap text-[10px] font-normal leading-tight text-muted-foreground" title={t("Likely between {a} and {b}: ratings are estimates, and fewer recent games make a wider range.", { a: team.rankRange[0], b: team.rankRange[1] })}>
                            {team.rankRange[0]}–{team.rankRange[1]}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {/* phones: the name stays on one line; the league tag drops to the line below */}
                        <div className="flex min-w-0 items-center">
                          <Link
                            href={`/team/${team.id}`}
                            title={team.name}
                            className="hidden font-medium hover:text-primary transition-colors sm:inline"
                          >
                            {team.name}
                          </Link>
                          {(() => {
                            const { base, age } = phoneName(team.name, team.program);
                            return (
                              <Link
                                href={`/team/${team.id}`}
                                title={team.name}
                                className="flex min-w-0 gap-1 text-[13px] font-medium tracking-[-0.01em] hover:text-primary transition-colors sm:hidden"
                              >
                                <span className="truncate">{base}</span>
                                {age && <span className="shrink-0">{age}</span>}
                              </Link>
                            );
                          })()}
                          {/* wrapped: .league-tag sets display itself, which would beat `hidden` */}
                          {team.program && (
                            <span className="ml-2 hidden sm:inline">
                              <span className="league-tag">{team.program}</span>
                            </span>
                          )}
                          {team.proven && (
                            <span className="ml-1.5 hidden shrink-0 sm:inline"><ProvenMark p={team.proven} /></span>
                          )}
                        </div>
                        {/* columns hidden on small screens, folded into a second line */}
                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:hidden">
                          {team.program && <span className="shrink-0 sm:hidden"><span className="league-tag">{team.program}</span></span>}
                          {team.proven && <span className="shrink-0 sm:hidden"><ProvenMark p={team.proven} /></span>}
                          <span className="truncate">
                            <span className="sm:hidden">{stateLabel(team.state)} · {team.wins}-{team.losses}-{team.draws} · </span>
                            {team.gamesPlayed} {t("GP")} · {team.club}{clubUnsure(team) && "*"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 hidden md:table-cell truncate text-muted-foreground" title={team.club}>
                        {team.clubVerified ? (
                          <Link
                            href={`/club/${encodeURIComponent(team.club)}`}
                            className="hover:text-primary transition-colors"
                          >
                            {team.club}
                          </Link>
                        ) : (
                          <span>{team.club}</span>
                        )}
                        {clubUnsure(team) && <span title={t(CLUB_NOTE)}>*</span>}
                      </td>
                      <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground" title={stateTitle(team.state)}>
                        {stateLabel(team.state)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {team.score?.toFixed(1) ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-center hidden sm:table-cell text-muted-foreground">
                        {team.wins}-{team.losses}-{team.draws}
                      </td>
                      <td className="px-4 py-2.5 text-center hidden md:table-cell text-muted-foreground">
                        {team.gamesPlayed}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>

        {teams.some(clubUnsure) && (
          <p className="px-4 py-3 text-xs text-muted-foreground sm:px-6">* {t(CLUB_NOTE)}</p>
        )}

        {/* Pagination */}
        {footer && totalCount > 0 && totalCount <= PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--surface-line)] px-4 py-4 sm:px-6">
            <p className="lowbrow">{totalCount === 1 ? t("{n} team", { n: 1 }) : t("{n} teams", { n: totalCount.toLocaleString() })}</p>
            {footer}
          </div>
        )}
        {totalCount > 0 && (!footer || totalCount > PAGE_SIZE) && (
          <div className="flex flex-col items-center gap-3 border-t border-[var(--surface-line)] px-4 py-4 sm:flex-row sm:justify-between sm:px-6">
            <p className="lowbrow">
              {t("{a}-{b} of {n} teams", { a: page * PAGE_SIZE + 1, b: Math.min((page + 1) * PAGE_SIZE, totalCount), n: totalCount.toLocaleString() })}
            </p>
            {footer}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
              >
                {t("Previous")}
              </Button>
              <span className="whitespace-nowrap px-2 text-sm text-muted-foreground">
                {t("Page {a} of {b}", { a: page + 1, b: Math.ceil(totalCount / PAGE_SIZE) })}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * PAGE_SIZE >= totalCount}
              >
                {t("Next")}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
