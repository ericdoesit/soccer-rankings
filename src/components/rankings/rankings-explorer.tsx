"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { phoneName } from "@/components/rankings/team-name-cell";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LeagueStrength } from "@/components/rankings/league-strength";
import { chip } from "@/lib/ui-classes";
import { useT } from "@/components/locale-provider";

/**
 * The rankings table with its filters: the /rankings page and the home page (which opens on one
 * age group, gender, region and league so visitors see what they can filter).
 * "Proven only" keeps teams with 8+ games in the last 15 months against other leagues
 * (src/lib/data.ts getProvenRankings); proven teams carry a mark beside their name.
 */
export const PROGRAMS = ["MLS NEXT", "ECNL", "ECNL RL", "Pre-ECNL", "GA", "GA Aspire", "DPL", "EA", "EA2", "USL Academy", "N1", "NPL"];
export const PROVEN_MIN_CROSS = 8;

type Rec = { w: number; d: number; l: number };
interface RankedTeam {
  id: number;
  name: string;
  club: string;
  clubVerified?: boolean;
  state: string;
  ageGroup: string;
  gender: string;
  score: number;
  rank: number;
  previousRank: number | null;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  program?: string;
  proven: { cross: Rec; range: [number, number] | null } | null;
}

export const REGIONS = [
  { value: "National", label: "All regions" },
  { value: "Region4", label: "--- West ---" },
  { value: "Region3", label: "--- South ---" },
  { value: "Region2", label: "--- Midwest ---" },
  { value: "Region1", label: "--- East ---" },
  ...[
    { value: "AL", label: "Alabama" },
    { value: "AK", label: "Alaska" },
    { value: "AZ", label: "Arizona" },
    { value: "AR", label: "Arkansas" },
    { value: "CAN", label: "Northern California" },
    { value: "CAS", label: "Southern California" },
    { value: "CO", label: "Colorado" },
    { value: "CT", label: "Connecticut" },
    { value: "DE", label: "Delaware" },
    { value: "FL", label: "Florida" },
    { value: "GA", label: "Georgia" },
    { value: "HI", label: "Hawaii" },
    { value: "ID", label: "Idaho" },
    { value: "IL", label: "Illinois" },
    { value: "IN", label: "Indiana" },
    { value: "IA", label: "Iowa" },
    { value: "KS", label: "Kansas" },
    { value: "KY", label: "Kentucky" },
    { value: "LA", label: "Louisiana" },
    { value: "ME", label: "Maine" },
    { value: "MD", label: "Maryland" },
    { value: "MA", label: "Massachusetts" },
    { value: "MI", label: "Michigan" },
    { value: "MN", label: "Minnesota" },
    { value: "MS", label: "Mississippi" },
    { value: "MO", label: "Missouri" },
    { value: "MT", label: "Montana" },
    { value: "NE", label: "Nebraska" },
    { value: "NV", label: "Nevada" },
    { value: "NH", label: "New Hampshire" },
    { value: "NJ", label: "New Jersey" },
    { value: "NM", label: "New Mexico" },
    { value: "NY", label: "New York" },
    { value: "NC", label: "North Carolina" },
    { value: "ND", label: "North Dakota" },
    { value: "OH", label: "Ohio" },
    { value: "OK", label: "Oklahoma" },
    { value: "OR", label: "Oregon" },
    { value: "PA", label: "Pennsylvania" },
    { value: "RI", label: "Rhode Island" },
    { value: "SC", label: "South Carolina" },
    { value: "SD", label: "South Dakota" },
    { value: "TN", label: "Tennessee" },
    { value: "TX", label: "Texas" },
    { value: "UT", label: "Utah" },
    { value: "VT", label: "Vermont" },
    { value: "VA", label: "Virginia" },
    { value: "WA", label: "Washington" },
    { value: "WV", label: "West Virginia" },
    { value: "WI", label: "Wisconsin" },
    { value: "WY", label: "Wyoming" },
  ],
];

export interface RankingsFilters {
  region: string;
  ageGroup: string;
  gender: string;
  program: string;
  proven: boolean;
}
export const DEFAULT_FILTERS: RankingsFilters = { region: "National", ageGroup: "All", gender: "Both", program: "All", proven: false };

function ProvenMark({ p }: { p: NonNullable<RankedTeam["proven"]> }) {
  const t = useT();
  const tip = t("Proven: {r} (W-D-L) against teams from other leagues in the last 15 months", { r: `${p.cross.w}-${p.cross.d}-${p.cross.l}` }) +
    (p.range ? t("; likely rating {a}–{b}", { a: p.range[0].toFixed(1), b: p.range[1].toFixed(1) }) : "");
  return <span className="proven-tag" title={tip} aria-label={tip}>✓ {t("Proven")}</span>;
}

export function ProvenExplainer({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <p className={`text-xs leading-relaxed text-muted-foreground ${className}`}>
      <span className="proven-tag mr-1.5 align-middle">✓ {t("Proven")}</span>
      {t("teams have played {n}+ games in the last 15 months against teams from other leagues. Games inside a league only put its teams in order; games between leagues show how strong a team really is. When you compare teams from different leagues, trust proven ratings most.", { n: PROVEN_MIN_CROSS })}{" "}
      <Link href="/findings" className="font-medium text-foreground underline underline-offset-2">{t("Why this matters")}</Link>
    </p>
  );
}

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
  const { region, ageGroup, gender, program, proven } = f;
  const set = <K extends keyof RankingsFilters>(k: K) => (v: RankingsFilters[K] | null) => { if (v !== null) setFilters({ ...f, [k]: v }); };
  const setRegion = set("region"), setAgeGroup = set("ageGroup"), setGender = set("gender"), setProgram = set("program");
  const [league, setLeague] = useState("All");
  const [search, setSearch] = useState("");
  const [teams, setTeams] = useState<RankedTeam[]>([]);
  const [leagues, setLeagues] = useState<string[]>([]);
  // the page number belongs to one set of filters: changing a filter starts again at page 1
  const filterKey = JSON.stringify([region, ageGroup, gender, league, program, proven, search]);
  const [paged, setPaged] = useState({ key: filterKey, page: 0 });
  const page = paged.key === filterKey ? paged.page : 0;
  const setPage = (fn: (p: number) => number) => setPaged({ key: filterKey, page: fn(page) });
  const [loadedUrl, setLoadedUrl] = useState("");
  const [totalCount, setTotalCount] = useState(0);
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

  const sortedTeams = [...teams].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "rank": cmp = a.rank - b.rank; break;
      case "name": cmp = a.name.localeCompare(b.name); break;
      case "club": cmp = a.club.localeCompare(b.club); break;
      case "state": cmp = a.state.localeCompare(b.state); break;
      case "score": cmp = a.score - b.score; break;
      case "record": cmp = a.wins - b.wins; break;
      case "gp": cmp = a.gamesPlayed - b.gamesPlayed; break;
      default: cmp = a.rank - b.rank;
    }
    return sortDir === "asc" ? cmp : -cmp;
  });

  // only offer states and regions that have listed teams
  const [coverage, setCoverage] = useState<{ states: Record<string, number>; regions: Record<string, number> } | null>(null);
  useEffect(() => {
    fetch("/api/rankings?coverage=1")
      .then((r) => r.json())
      .then(setCoverage)
      .catch(() => {});
  }, []);
  const places = REGIONS.map((r) => ({ ...r, label: t(r.label) })).filter((r) => r.value === "National" || r.value === region ||
    (coverage
      ? (r.value.startsWith("Region") ? (coverage.regions[r.value] ?? 0) > 0 : (coverage.states[r.value] ?? 0) > 0)
      : r.value === "Region4"));
  // Labels for the closed menus: without items the trigger shows the raw value ("All")
  const ageItems = [{ value: "All", label: t("All ages") }, ...["U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "U18", "U19"].map((a) => ({ value: a, label: a })), { value: "U20", label: "U20 (USL Academy)" }];
  const genderItems = [{ value: "Both", label: t("Boys & girls") }, { value: "Boys", label: t("Boys") }, { value: "Girls", label: t("Girls") }];
  const programItems = [{ value: "All", label: t("All leagues") }, ...PROGRAMS.map((p) => ({ value: p, label: p }))];
  const eventItems = [{ value: "All", label: t("All events") }, ...leagues.map((l) => ({ value: l, label: l }))];

  useEffect(() => {
    fetch("/api/rankings?leagues=list")
      .then((r) => r.json())
      .then(setLeagues)
      .catch(() => {});
  }, []);

  const params = new URLSearchParams();
  if (region !== "National") params.set("region", region);
  if (ageGroup !== "All") params.set("ageGroup", ageGroup);
  if (gender !== "Both") params.set("gender", gender);
  if (league !== "All") params.set("league", league);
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
            <SelectItem value="All">{t("All ages")}</SelectItem>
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
            <SelectItem value="Both">{t("Boys & girls")}</SelectItem>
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
            {PROGRAMS.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select items={eventItems} value={league} onValueChange={(v) => v !== null && setLeague(v)}>
          <SelectTrigger className="col-span-2 w-full sm:w-[200px]">
            <SelectValue placeholder={t("Event")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">{t("All events")}</SelectItem>
            {leagues.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <button type="button" onClick={() => setFilters({ ...f, proven: !proven })} aria-pressed={proven}
          className={`${chip(proven)} col-span-2 h-9 justify-center px-4 text-sm sm:col-span-1`}>
          {proven ? "✓ " : ""}{t("Proven only")}
        </button>

        <Input
          placeholder={t("Search teams")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="col-span-2 w-full sm:w-auto sm:min-w-[160px] sm:flex-1"
        />
      </div>

      <ProvenExplainer className="mb-8 max-w-5xl" />

      {showLeagueStrength && ageGroup !== "All" && gender !== "Both" && (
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
                    { key: "rank", label: "#", className: "w-11 sm:w-20", align: "" },
                    { key: "name", label: t("Team"), className: "", align: "" },
                    { key: "club", label: t("Club"), className: "hidden md:table-cell w-56", align: "" },
                    { key: "state", label: t("State"), className: "hidden sm:table-cell w-20", align: "" },
                    { key: "score", label: t("Score"), className: "w-14 sm:w-20", align: "text-right" },
                    { key: "record", label: t("W-L-D"), className: "hidden sm:table-cell w-28", align: "text-center" },
                    { key: "gp", label: t("GP"), className: "hidden md:table-cell w-16", align: "text-center" },
                  ].map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 ${col.className} ${col.align} ${col.key ? "cursor-pointer hover:text-foreground select-none transition-colors" : ""}`}
                      onClick={() => col.key && handleSort(col.key)}
                    >
                      {col.label}
                      {sortBy === col.key && (
                        <span className="ml-1">{sortDir === "asc" ? "▲" : "▼"}</span>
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
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      {t("No teams found matching your filters.")}
                    </td>
                  </tr>
                ) : (
                  sortedTeams.map((team) => (
                    <tr
                      key={team.id}
                      className="border-b border-border/50 hover:bg-muted/50 transition-colors"
                    >
                      <td className="rank-num px-4 py-2.5">{team.rank}</td>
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
                            <span className="sm:hidden">{team.state} · {team.wins}-{team.losses}-{team.draws} · </span>
                            {team.gamesPlayed} {t("GP")} · {team.club}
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
                      </td>
                      <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">
                        {team.state}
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

        {/* Pagination */}
        {footer && totalCount > 0 && totalCount <= PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--surface-line)] px-4 py-4 sm:px-6">
            <p className="lowbrow">{t("{n} teams", { n: totalCount.toLocaleString() })}</p>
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
