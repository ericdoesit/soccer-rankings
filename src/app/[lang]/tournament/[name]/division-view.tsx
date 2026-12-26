import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import Link from "next/link";
import { Check, Cross } from "@/components/marks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getTeamName } from "@/lib/data";
import { formatDates } from "@/lib/events";
import type { TournamentView, Division, Side } from "@/lib/tournament-view";
import { chip } from "@/lib/ui-classes";
import type { EventAccuracy } from "@/lib/event-accuracy";
import { EventAccuracyPanel } from "@/components/tournament/event-accuracy";
import { Trophy } from "@/components/trophy";
import type { T, Locale } from "@/lib/i18n";

type L = { t: T; lang: Locale };

const pct = (c: number, n: number) => (n ? `${Math.round((100 * c) / n)}%` : "—");

function Picks({ c, n, t }: { c: number; n: number; t: T }) {
  if (!n) return <span className="text-xs text-muted-foreground">{t("no rated matchups")}</span>;
  return <span className="text-xs text-muted-foreground">{t("ratings picked {a} of {b} winners ({p})", { a: c, b: n, p: pct(c, n) })}</span>;
}

/** Homegrown or Academy, beside each team at events that mix the two */
function SideTag({ side, t }: { side: Side | null | undefined; t: T }) {
  if (!side) return null;
  return (
    <span className={`shrink-0 rounded-sm border px-1 text-[11px] font-medium ${side === "HG" ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
      title={t(side === "HG" ? "Homegrown Division" : "Academy Division")}>{side}</span>
  );
}

function DivisionCard({ d, l, sides }: { d: Division; l: L; sides: TournamentView["sides"] }) {
  const { t, lang } = l;
  return (
    <Card className="mb-4">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="heading-sm">{d.label}</CardTitle>
          <Picks c={d.picks.correct} n={d.picks.decided} t={t} />
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        {/* fixed columns, so every group lines up whatever its team names are */}
        <table className="keep-align w-full text-sm md:table-fixed">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 md:w-14"><ColumnHeading label={"#"} tip={t(TIP.placeGroup)} /></th>
              <th className="px-4 py-2"><ColumnHeading label={t("Team")} tip={t(TIP.teamClub)} /></th>
              <th className="hidden px-3 py-2 text-center sm:table-cell md:w-[4.75rem]"><ColumnHeading label={t("WLD")} tip={t(TIP.wldGroup)} /></th>
              <th className="hidden px-3 py-2 text-center sm:table-cell md:w-20"><ColumnHeading label={t("GF-GA")} tip={t(TIP.gfgaGroup)} /></th>
              <th className="px-3 py-2 text-center md:w-14"><ColumnHeading label={t("Pts")} tip={t(TIP.pts)} /></th>
              <th className="px-3 py-2 text-center md:w-[6.25rem]"><ColumnHeading label={t("Rating")} tip={t(TIP.rating)} /></th>
              <th className="hidden px-4 py-2 text-center sm:table-cell md:w-[7.5rem]"><ColumnHeading wrap label={t("State Ranking")} tip={t(TIP.stateRank)} /></th>
            </tr>
          </thead>
          <tbody>
            {d.standings.map((r, i) => (
              <tr key={r.teamId} className={`border-b last:border-b-0 border-border/50 ${i === 0 ? "bg-primary/5" : ""}`}>
                <td className="px-4 py-2 tabular-nums text-muted-foreground">{i === 0 ? <Trophy label={t("Top of the group")} /> : i + 1}</td>
                <td className="px-4 py-2">
                  <Link href={`/team/${r.teamId}`} className="mr-2 font-medium hover:text-primary">{r.name}</Link>
                  {r.side && <span className="mr-2"><SideTag side={r.side} t={t} /></span>}
                  {r.clubSlug && <Link href={`/club/${r.clubSlug}`} className="inline-block text-xs text-muted-foreground hover:text-primary">{r.club}</Link>}
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums sm:hidden">{r.w}-{r.l}-{r.d}{r.stateRank ? ` · ${r.stateRank}` : ""}</div>
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums hidden sm:table-cell">{r.w}-{r.l}-{r.d}</td>
                <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums text-muted-foreground hidden sm:table-cell">{r.gf}-{r.ga}</td>
                <td className="px-3 py-2 text-center tabular-nums font-semibold">{r.pts}</td>
                <td className="px-3 py-2 text-center tabular-nums">{r.rating === null ? "—" : r.rating.toFixed(1)}</td>
                <td className="px-4 py-2 text-center tabular-nums hidden sm:table-cell">{r.stateRank ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <details className="border-t border-[var(--surface-line)]">
          <summary className="cursor-pointer px-6 py-4 text-xs text-muted-foreground hover:text-foreground">{t("{n} games", { n: d.games.length })}</summary>
          <div className="divide-y divide-border/50">
            {d.games.map((g) => (
              <Link key={g.id} href={`/match/${g.id}`} className="flex items-center gap-3 px-6 py-2 text-sm hover:bg-muted/50">
                <span className="w-24 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDates(g.date, null, lang)}</span>
                <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
                  <span className={`truncate ${g.hs > g.as ? "font-semibold" : "text-muted-foreground"}`}>{getTeamName(g.home)}</span>
                  <SideTag side={sides[g.home]} t={t} />
                </span>
                <span className="tabular-nums font-semibold">{g.hs}–{g.as}</span>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <SideTag side={sides[g.away]} t={t} />
                  <span className={`truncate ${g.as > g.hs ? "font-semibold" : "text-muted-foreground"}`}>{getTeamName(g.away)}</span>
                </span>
                <span className="w-5 text-center text-xs" title={t(g.pick === null ? "draw or unrated team" : g.pick ? "higher-rated team won" : "upset: lower-rated team won")}>
                  {g.pick === null ? "" : g.pick ? <Check label={t("higher-rated team won")} /> : <Cross label={t("upset: lower-rated team won")} />}
                </span>
              </Link>
            ))}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

export function DivisionView({ v, age, tabs, accuracy, l }: { v: TournamentView; age: string | null; tabs: React.ReactNode; accuracy?: EventAccuracy | null; l: L }) {
  const { t, lang } = l;
  const groups = age ? v.groups.filter((g) => g.key === age) : v.groups;
  const base = `/tournament/${encodeURIComponent(v.name)}`;
  const pill = chip;
  const short = (g: { gender: string; ageGroup: string }) => `${g.gender === "Girls" ? "G" : "B"}${g.ageGroup}`;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="display mb-2">{v.name.trim()}</h1>
      <p className="lowbrow mb-4">
        {formatDates(v.start, v.end, lang)} · {t("{n} games", { n: v.games.toLocaleString() })} · {t("{n} teams", { n: v.teams.toLocaleString() })} ·{" "}
        {t("{n} divisions", { n: v.groups.reduce((n, g) => n + g.divisions.length, 0) })}
      </p>
      {tabs}
      {accuracy ? <EventAccuracyPanel a={accuracy} l={l} /> : (
      <Card className="mb-6">
        <CardContent className="text-sm">
          <p>
            <span className="font-semibold">{t("Ratings check:")}</span>{" "}
            {v.picks.decided
              ? <>{t("the higher-rated team won {a} of {b} games with a winner ({p}); {d} games were draws.", { a: v.picks.correct, b: v.picks.decided, p: pct(v.picks.correct, v.picks.decided), d: v.picks.draws })}</>
              : <>{t("not enough rated teams here to check (young age groups often have no ratings yet).")}</>}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Uses today's ratings, which already include these games, so it flatters the ratings for older events.")}
          </p>
        </CardContent>
      </Card>
      )}
      {accuracy && (
        <p className="mb-6 text-xs text-muted-foreground">
          {t("The ratings and the right or wrong marks in the tables below are today's, which include these games.")}
        </p>
      )}
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href={base} scroll={false} className={pill(!age)}>{t("All ages")}</Link>
        {v.groups.map((g) => (
          <Link key={g.key} href={`${base}?age=${encodeURIComponent(g.key)}`} scroll={false} className={pill(age === g.key)}>{short(g)}</Link>
        ))}
      </div>
      {/* the key sits with the tables it explains; the icon stays outside the text so browser translation can't move it */}
      <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Trophy label={t("Trophy")} />
        <p>{t("Top of the group by points (3 for a win, 1 for a draw). Playoff and final games count the same as group games.")}</p>
      </div>
      {Object.keys(v.sides).length > 0 && (
        <p className="mb-6 text-xs text-muted-foreground">{t("HG is the MLS NEXT Homegrown Division and AD is the Academy Division: the one each team played for here.")}</p>
      )}
      {groups.map((g) => (
        <section key={g.key} className="mb-8">
          <p className="lowbrow mb-3">{t(g.gender)} {g.ageGroup}</p>
          {g.divisions.map((d) => <DivisionCard key={d.key} d={d} l={l} sides={v.sides} />)}
        </section>
      ))}
    </div>
  );
}
