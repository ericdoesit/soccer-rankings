import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMlsNational, getMlsPredictions, type MlsPick, type MlsTeamRow } from "@/lib/mlsnext";
import { chip } from "@/lib/ui-classes";
import { getRankings } from "@/lib/data";
import { getAllEventAccuracy } from "@/lib/event-accuracy";
import { tFor, numberLocale, type Locale } from "@/lib/i18n";
import { NationalRankings } from "./national";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/mls-next">) {
  const { t } = await tFor(params);
  const sp = await searchParams;
  return { title: `${leagueTitle(one(sp.division))} · ${t(isSeason(sp) ? "Season" : "Rankings")} · Youth Soccer Rankings` };
}

const pct = (x: number) => `${Math.round(100 * x)}%`;
const DIVISIONS = [{ key: "homegrown", label: "Homegrown Division" }, { key: "academy", label: "Academy Division" }];
const fmtDate = (iso: string, lang: Locale) => new Date(iso).toLocaleString(numberLocale(lang), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });


const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
/** one page per league: the rankings, and the season (table and coming games) on its own tab. Older links name a conference only. */
const isSeason = (sp: Record<string, string | string[] | undefined>) => one(sp.view) === "season" || (!sp.view && !!sp.conf);
const leagueTitle = (division?: string) => `MLS NEXT ${division === "academy" ? "Academy" : "Homegrown"}`;

function Pill({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false}
      className={chip(on)}>
      {children}
    </Link>
  );
}

function Team({ name, id }: { name: string; id: number | null }) {
  return id ? <Link href={`/team/${id}`} className="hover:underline">{name}</Link> : <span>{name}</span>;
}

function Bar({ m }: { m: MlsPick }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className="bg-primary" style={{ width: pct(m.win) }} />
      <div className="bg-muted-foreground/40" style={{ width: pct(m.draw) }} />
      <div className="bg-foreground/70" style={{ width: pct(m.loss) }} />
    </div>
  );
}

export default async function MlsNextPage({ params, searchParams }: PageProps<"/[lang]/mls-next">) {
  const { t, lang } = await tFor(params);
  const data = getMlsPredictions();
  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="display mb-4">MLS NEXT</h1>
        <p className="text-muted-foreground">{t("No predictions yet. Check back soon.")}</p>
      </div>
    );
  }
  const sp = await searchParams;
  const division = DIVISIONS.some((d) => d.key === one(sp.division)) ? one(sp.division)! : "homegrown";
  const views = (d: string, a: string, on: "season" | "rankings") => (
    <div className="mb-6 flex flex-wrap gap-2">
      <Pill href={`/mls-next?division=${d}&age=${a}`} on={on === "rankings"}>{t("Rankings")}</Pill>
      <Pill href={`/mls-next?view=season&division=${d}&age=${a}`} on={on === "season"}>{t("Season")}</Pill>
    </div>
  );
  // every team in the country, by division and age
  const national = getMlsNational();
  if (national && !isSeason(sp)) {
    const natAges = Object.keys(national.lists).filter((k) => k.startsWith(`${division}|`)).map((k) => k.split("|")[1]).sort();
    const a = natAges.includes(one(sp.age) ?? "") ? one(sp.age)! : natAges.includes("U15") ? "U15" : natAges[0];
    const to = (d: string, x: string) => `/mls-next?division=${d}&age=${x}`;
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="display mb-3">{leagueTitle(division)}</h1>
        <p className="mb-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("Every MLS NEXT team in the country with enough games, by division and age, on the same ratings as the rest of the site.")}
        </p>
        {views(division, a, "rankings")}
        <div className="mb-3 flex flex-wrap gap-2">
          {DIVISIONS.map((d) => <Pill key={d.key} href={to(d.key, a)} on={d.key === division}>{t(d.label)}</Pill>)}
        </div>
        <div className="mb-6 flex flex-wrap gap-2">
          {natAges.map((x) => <Pill key={x} href={to(division, x)} on={x === a}>{x}</Pill>)}
        </div>
        <NationalRankings rows={national.lists[`${division}|${a}`] ?? []} title={`${t(DIVISIONS.find((d) => d.key === division)!.label)} · ${a}`} t={t} />
        <p className="mt-4 text-xs text-muted-foreground">{t("Updated {d}.", { d: new Date(national.generatedAt).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", year: "numeric" }) })}</p>
      </div>
    );
  }
  // conferences with a California team (src/lib/scope.ts); each shows its whole table
  const scopeTeams = new Set(getRankings({ limit: Number.MAX_SAFE_INTEGER }).filter((x) => !x.visiting).map((x) => x.id));
  const inDiv = data.conferences.filter((c) => c.division === division && c.teams.some((tm) => tm.teamId !== null && scopeTeams.has(tm.teamId)));
  const ages = [...new Set(inDiv.map((c) => c.ageGroup))].sort();
  const age = ages.includes(one(sp.age) ?? "") ? one(sp.age)! : ages.includes("U15") ? "U15" : ages[0];
  const confs = inDiv.filter((c) => c.ageGroup === age)
    .sort((a, b) => Number(b.west) - Number(a.west) || a.conference.localeCompare(b.conference));
  const conf = confs.find((c) => c.conference === one(sp.conf)) ?? confs[0];
  const href = (d: string, a: string, c?: string) => `/mls-next?view=season&division=${d}&age=${a}${c ? `&conf=${encodeURIComponent(c)}` : ""}`;

  // MLS NEXT events we graded, latest first
  const pastEvents = getAllEventAccuracy().filter((e) => /^MLS NEXT (Fest|Cup)/i.test(e.name) && e.overall.decided > 0)
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="display mb-3">{leagueTitle(division)}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {t("2026-27 season, Homegrown and Academy Divisions. Each upcoming game is predicted from the two teams' ratings, and each conference's remaining schedule is played out 10,000 times to project the final table. Tables rank by points per game, as MLS NEXT does.")}
        {data.score && <> {t("So far {a} of {b} predicted games ({p}) went the way we said was most likely.", { a: data.score.correct, b: data.score.games, p: pct(data.score.correct / data.score.games) })}</>}
      </p>

      {national && views(division, age, "season")}
      <div className="mb-3 flex flex-wrap gap-2">
        {DIVISIONS.map((d) => <Pill key={d.key} href={href(d.key, age)} on={d.key === division}>{t(d.label)}</Pill>)}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {ages.map((a) => <Pill key={a} href={href(division, a, conf?.conference)} on={a === age}>{a}</Pill>)}
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {confs.map((c) => <Pill key={c.conference} href={href(division, age, c.conference)} on={c === conf}>{c.conference}</Pill>)}
      </div>

      {conf && (
        <>
          <Card className="mb-6">
            <CardHeader className="pb-2">
              <CardTitle className="heading-sm">{conf.conference} · {age} · {t("projected final table")}</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full table-fixed text-sm sm:table-auto">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="px-4 py-2 text-left"><ColumnHeading label={t("Team")} tip={t(TIP.team)} /></th>
                    <th className="hidden px-2 py-2 text-right sm:table-cell"><ColumnHeading label={t("WLD")} tip={t(TIP.wldSeason)} /></th>
                    <th className="hidden px-2 py-2 text-right sm:table-cell"><ColumnHeading label={t("GF-GA")} tip={t(TIP.gfgaSeason)} /></th>
                    <th className="w-14 px-2 py-2 text-right sm:w-auto"><ColumnHeading label={t("PPG now")} tip={t(TIP.ppgNow)} /></th>
                    <th className="w-[4.5rem] px-2 py-2 text-right sm:w-auto"><ColumnHeading label={t("Projected")} tip={t(TIP.projected)} /></th>
                    <th className="hidden px-2 py-2 text-right sm:table-cell"><ColumnHeading label={t("1st")} tip={t(TIP.first)} /></th>
                    <th className="w-16 px-4 py-2 text-right sm:w-auto"><ColumnHeading label={t("Top 4")} tip={t(TIP.top4)} /></th>
                  </tr>
                </thead>
                <tbody>
                  {conf.teams.map((tm: MlsTeamRow) => (
                    <tr key={tm.name} className="border-b last:border-0">
                      <td className="px-4 py-2">
                        <Team name={tm.club} id={tm.teamId} />
                        {tm.assumed && <span className="ml-1.5 text-[11px] text-muted-foreground">({t("no data")})</span>}
                        {tm.provisional && <span className="ml-1.5 text-[11px] text-muted-foreground" title={t("Fewer than 4 games: rating is a rough estimate")}>({t("few games")})</span>}
                        <div className="mt-0.5 text-xs text-muted-foreground tabular-nums sm:hidden">{tm.w}-{tm.l}-{tm.d}{tm.first >= 0.005 ? ` · ${t("1st")} ${pct(tm.first)}` : ""}</div>
                      </td>
                      <td className="hidden px-2 py-2 text-right tabular-nums sm:table-cell">{tm.w}-{tm.l}-{tm.d}</td>
                      <td className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{tm.gf}-{tm.ga}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{tm.ppm.toFixed(2)}</td>
                      <td className="px-2 py-2 text-right tabular-nums font-medium">{tm.expPpm.toFixed(2)}</td>
                      <td className="hidden px-2 py-2 text-right tabular-nums sm:table-cell">{tm.first >= 0.005 ? pct(tm.first) : "–"}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{tm.top4 >= 0.005 ? pct(tm.top4) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="heading-sm">{t("Next {d} days · {n} games", { d: data.days, n: conf.upcoming.length })}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {t("Each bar shows the chance of a home win, a draw and an away win. Flex and Pro Pathway games are included but don't count in the table. Times are Pacific.")}
              </p>
            </CardHeader>
            <CardContent className="divide-y">
              {conf.upcoming.length === 0 && <p className="py-3 text-sm text-muted-foreground">{t("No games scheduled in this window.")}</p>}
              {conf.upcoming.map((m) => (
                <div key={m.matchId} className="py-2.5">
                  <p className="mb-1 text-[11px] text-muted-foreground">
                    {fmtDate(m.startTime, lang)}{m.location ? ` · ${m.location}` : ""}{m.kind !== "league" ? ` · ${m.kind === "flex" ? "Flex" : "Pro Pathway"}` : ""}
                  </p>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate"><Team name={m.home} id={m.homeTeamId} /></span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{pct(m.win)} · {pct(m.draw)} · {pct(m.loss)}</span>
                    <span className="truncate text-right"><Team name={m.away} id={m.awayTeamId} /></span>
                  </div>
                  <div className="mt-1.5"><Bar m={m} /></div>
                  {m.noData && <p className="mt-1 text-[11px] text-muted-foreground">{t("One team has no rating yet; it counts as an average team in its conference.")}</p>}
                </div>
              ))}
            </CardContent>
          </Card>

          {pastEvents.length > 0 && (
            <Card className="mt-6">
              <CardHeader className="pb-2">
                <CardTitle className="heading-sm">{t("Past events")}</CardTitle>
                <p className="text-xs text-muted-foreground">{t("Each event's page has its results and how our predictions did.")}</p>
              </CardHeader>
              <CardContent className="divide-y">
                {pastEvents.map((e) => (
                  <div key={e.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link href={`/tournament/${encodeURIComponent(e.name)}`} className="font-medium hover:underline">{e.name}</Link>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{t("favorite won {p}", { p: pct(e.overall.favWon / e.overall.decided) })}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
      <p className="mt-4 text-xs text-muted-foreground">{t("Updated {d}.", { d: new Date(data.generatedAt).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", year: "numeric" }) })}</p>
    </div>
  );
}
