import { Card, CardContent } from "@/components/ui/card";
import { getStats, RANK_RULES } from "@/lib/data";
import { getAreas } from "@/lib/explore";
import { WestMap } from "@/components/west-map";
import Link from "next/link";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { getAboutCharts } from "@/lib/about-charts";
import { HBars } from "@/components/about/charts";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";

/** 2026-27 season: school-year age groups (Aug 1 – Jul 31); U## = 2027 − school birth year */
const SEASON_END = 2027;
const format = (u: number) => (u >= 13 ? "11v11" : u >= 11 ? "9v9" : u >= 9 ? "7v7" : "4v4 / 5v5");

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { t } = await tFor(params);
  const stats = getStats();
  const areas = getAreas();
  const charts = getAboutCharts();
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const typeColor = { "Elite & national leagues": "red", "State & local leagues": "blue", "Tournaments & showcases": "gold", "State Cups & championships": "green" } as const;
  const ageRows = Array.from({ length: 14 }, (_, i) => 2008 + i).map((by) => ({
    by,
    early: SEASON_END - by,      // born Jan–Jul: school year that ends in their birth year
    late: SEASON_END - by - 1,   // born Aug–Dec: school year that ends the following year
  }));

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title={t("About")} tail={t("how the ratings work.")}
        intro={<>{t("How the ratings are made and how well they predict. For what they show about leagues and the US youth system, see")}{" "}<Link href="/findings" className="font-medium text-foreground underline underline-offset-2">{t("Findings")}</Link>.</>}
      />

      <div className="space-y-6">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("How It Works")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("Youth Soccer Rankings rates competitive youth club teams in the Western US. Each team has a score measured in **goals**. To predict the goal difference when two teams play, subtract one team's score from the other's."))}</p>
              <p>{t("For example, if Team A has a score of 3.6 and Team B has a score of 1.5, expect Team A to win by about 2 goals. Compare teams within the same age group and gender, since older age groups sit higher on the shared rating scale.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("The Enhanced Massey Rating System")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("Ratings come from an Enhanced Massey rating system, a long-standing method in sports analytics. It finds the team strengths that best explain the goal differences in every game we have.")}</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>{rich(t("**Margin cap (6 goals).** A 10-0 win counts the same as a 6-0 win, so blowouts don't distort the ratings."))}</li>
                <li>{rich(t("**Recent games count more.** A game's weight halves about every 3.5 months (105 days)."))}</li>
                <li>{rich(t("**Last season counts a quarter.** Rosters change every August, so games from before Aug 1 count at a quarter of their weight."))}</li>
                <li>{rich(t("**League ties.** Each team is very lightly tied to the league it plays in most, so that groups of teams that rarely meet, such as MLS NEXT conferences in different regions, are rated on one scale. Wherever real games connect them, the games decide."))}</li>
                <li>{rich(t("**Every game is treated as neutral.** Most results don't record which team was at home, so there is no home-field adjustment."))}</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Games counted")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("We rate **{n} games** involving Western teams:", { n: stats.westGames.toLocaleString() }))}</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>{t("national leagues: MLS NEXT, ECNL and ECNL Regional League, Girls Academy, Elite Academy League, USL Academy and more")}</li>
                <li>{t("state and local leagues, N1 and NPL")}</li>
                <li>{t("State Cups and regional championships")}</li>
                <li>{t("tournaments and showcases")}</li>
              </ul>
              <p>{t("Ratings are recalculated whenever new results come in.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("What We Count")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("A rating is only as good as the games behind it. We don't rate a league on its own: league games, local leagues, tournaments, showcases and State Cups all go into one rating, so a team that plays a weekend showcase against a team from another league connects the two leagues.")}</p>
            </div>

            <div className="insight-row mt-5">
              <div className="insight">
                <div className="i-num">{charts.westGames.toLocaleString()}</div>
                <p>{t("games involving Western teams, every one counted in the ratings")}</p>
              </div>
              <div className="insight">
                <div className="i-num">{charts.competitions.toLocaleString()}</div>
                <p>{t("leagues, tournaments, showcases and cups those games come from")}</p>
              </div>
              <div className="insight">
                <div className="i-num">{charts.socalTeams.toLocaleString()}</div>
                <p>{t("Southern California teams with 10+ rated games and 5+ games in one league this season, local leagues included")}</p>
              </div>
            </div>

            <div className="mt-8">
              <p className="chart-title">{t("Where the games come from")}</p>
              <HBars
                rows={charts.gamesByType.map((g) => ({ label: t(g.type), v: g.games, c: typeColor[g.type as keyof typeof typeColor], end: `${g.games.toLocaleString()} · ${pct(g.games / charts.westGames)}`,
                }))}
              />
            </div>

          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Which Teams Are Listed")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("Every team with games gets a rating. The rankings list a Western team when it has:")}</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>{t("at least {n} rated games in the last 15 months", { n: RANK_RULES.minGames })}</li>
                <li>{t("at least {n} of them in tracked competitions: elite leagues, N1, State Cups, championships and major showcases", { n: RANK_RULES.minTrackedGames })}</li>
                <li>{t("at least {n} games against teams that also play tracked competitions", { n: RANK_RULES.minQualityOpponentGames })}</li>
                <li>{t("a schedule stronger than the weakest {p}% in its age group", { p: Math.round(RANK_RULES.minSchedulePercentile * 100) })}</li>
                <li>{t("a game this season, once the season is two months old (January 1 for U15 and older, whose high school season runs in the fall)")}</li>
              </ul>
              <p>{t("Teams that only play local leagues stay in the directory, and their games still count in everyone's ratings. Teams from other regions are rated when they play Western teams but aren't listed.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("2026-27 Age Groups")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("From the 2026-27 season, youth soccer groups players by **school year** (August 1 – July 31) instead of calendar birth year. A player born from January through July plays with their birth year; a player born from August through December plays one group younger, with the next year's birthdays. Age groups move up one every August 1."))}</p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs">
                    <th>{t("Birth year")}</th>
                    <th>{t("Born Jan–Jul")}</th>
                    <th>{t("Born Aug–Dec")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ageRows.map((r) => (
                    <tr key={r.by} className="border-t border-[var(--surface-line)]">
                      <td className="font-medium tabular-nums">{r.by}</td>
                      <td className="tabular-nums">U{r.early} <span className="text-muted-foreground">· {format(r.early)}</span></td>
                      <td className="tabular-nums">U{r.late} <span className="text-muted-foreground">· {format(r.late)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {t("For the 2026-27 season (August 2026 – July 2027). Example: a player born in March 2014 is U13; one born in October 2014 is U12. Game format moves from small-sided to 7v7 at U9, 9v9 at U11 and 11v11 at U13.")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Predictive Power")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("A rating system is only as good as its predictions. Flipping a coin picks the winner half the time; no system gets close to every game, because soccer has a lot of chance in it.")}</p>
              <p>{rich(t("To test ours, we rated teams using only games played before October 1, 2026, then predicted the next six weeks of games involving Western teams. The higher-rated team won **76% of the games that weren't draws**, and about 90% when it was favored by 2 goals or more. The same test in spring 2026 gave 75%."))}</p>
              <p>{t("National events are harder, because they bring together teams from groups that rarely play each other. At the 2026 MLS NEXT Cup the league ties raised the share of winners picked in the U13/U14 Championship from 69% to 76%, and halved the average miss on the goal margin in the Homegrown brackets, from 3.9 to 1.8 goals.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-4">{t("Coverage: Region IV")}</h2>
            <p className="body-text mb-6">
              {rich(t("We cover **US Youth Soccer Region IV**, the 13 Western states. California is split into Cal South and Cal North, the way its two state associations run it. Ten of the states are ranked; Alaska, Hawaii and Wyoming stay in the directory but aren't ranked."))}{" "}
              <Link href="/states" className="font-medium text-foreground underline underline-offset-2">{t("Browse the states")}</Link>{" "}
              {t("for each one's leagues, clubs and teams.")}
            </p>
            {/* the same map as the States page: each area links to its state page */}
            <div className="mb-6 grid gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
              <WestMap
          t={t}
                className="mx-auto w-full max-w-[380px]"
                areas={areas.map(({ area, clubs, teams }) => ({ code: area.code, slug: area.slug, name: area.name, teams, clubs: clubs.length }))}
              />
              <div className="grid content-start gap-4">
                {[
                  {
                    name: t("West"),
                    note: t("N1 West conference; New Mexico plays in the South conference with west Texas"),
                    states: ["Arizona", "Cal North", "Cal South", "Colorado", "Nevada", t("New Mexico"), "Utah", t("Wyoming (not ranked)")],
                  },
                  {
                    name: t("Northwest"),
                    note: t("N1 Northwest conference"),
                    states: [t("Alaska (not ranked)"), t("Hawaii (not ranked)"), "Idaho", "Montana", "Oregon", "Washington"],
                  },
                ].map((group) => (
                  <div key={group.name} className="surface p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="size-2.5 rounded-full bg-[var(--brand)]" aria-hidden />
                      <span className="font-semibold text-foreground">{group.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">{group.note}</p>
                    <ul className="space-y-0.5">
                      {group.states.map((st) => (
                        <li key={st} className="text-xs text-muted-foreground">{st}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            <h3 className="heading-sm mb-2">{t("Why Region IV")}</h3>
            <ul className="body-text space-y-2 list-disc pl-5">
              <li>{rich(t("**It's how Western youth soccer is organized.** Region IV is US Youth Soccer's Western region: its state associations, State Cups, Far West Regional Championships and Olympic Development Program all run on these 13 states."))}</li>
              <li>{rich(t("**Western teams play each other.** The elite leagues group the West the same way: N1's West and Northwest conferences cover every Region IV state except New Mexico, and ECNL, Girls Academy, DPL and MLS NEXT run Western conferences and showcases (Surf Cup, DPL Western Regional, GA West). Teams that play each other often can be compared accurately."))}</li>
              <li>{rich(t("**Depth over breadth.** We'd rather cover every competitive league, club and team in the West than rank the whole country thinly. Teams from other regions still count in the ratings when they play Western teams, so national strength is reflected."))}</li>
              <li>{rich(t("**Alaska, Hawaii and Wyoming** are part of Region IV and stay in our directory, but have too few elite-league teams or cross-state games to be ranked reliably on the same scale."))}</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
