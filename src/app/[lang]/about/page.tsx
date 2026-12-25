import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import { Card, CardContent } from "@/components/ui/card";
import { getStats, RANK_RULES } from "@/lib/data";
import Link from "next/link";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { getAboutCharts } from "@/lib/about-charts";
import { HBars } from "@/components/about/charts";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";

/** 2026-27 season: school-year age groups (Aug 1 – Jul 31); U## = 2027 − school birth year */
const SEASON_END = 2027;
const format = (u: number) => (u >= 13 ? "11v11" : u >= 11 ? "9v9" : u >= 9 ? "7v7" : "4v4 / 5v5");

export async function generateMetadata({ params }: PageProps<"/[lang]/about">) {
  const { t } = await tFor(params);
  return { title: `${t("About")} · Youth Soccer Rankings` };
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { t } = await tFor(params);
  const stats = getStats();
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
            <h2 className="heading-sm mb-3">{t("How it works")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("Youth Soccer Rankings rates competitive youth club teams in California. Each team has a rating measured in **goals**. To predict the goal difference when two teams play, subtract one team's rating from the other's."))}</p>
              <p>{t("For example, if Team A has a rating of 3.6 and Team B has a rating of 1.5, expect Team A to win by about 2 goals. Compare teams within the same age group and gender, since older age groups sit higher on the shared rating scale.")}</p>
              <p>{t("The date of the latest update is at the bottom of every page.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("The Enhanced Massey rating system")}</h2>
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
              <p>{rich(t("We rate **{n} games** involving California teams:", { n: stats.scopeGames.toLocaleString() }))}</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>{t("national leagues: MLS NEXT, ECNL and ECNL RL, Girls Academy, Elite Academy League, USL Academy and more")}</li>
                <li>{t("state and local leagues, N1 and NPL")}</li>
                <li>{t("State Cups and regional championships")}</li>
                <li>{t("tournaments and showcases")}</li>
              </ul>
              <p>{t("Ratings are recalculated each time new results are added.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("What we count")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("A rating is only as good as the games behind it. We don't rate a league on its own: league games, local leagues, tournaments, showcases and State Cups all go into one rating, so a team that plays a weekend showcase against a team from another league connects the two leagues.")}</p>
              <p>{t("We leave out recreational programs: in-house town and parish leagues, AYSO, and the recreation tiers of larger leagues. Their teams aren't picked by tryout, so their games would distort the ratings of competitive teams. A few examples we don't count: Mother Lode Youth Soccer League, Capital Soccer Alliance, and the NorCal Super Rec League and Cup.")}</p>
            </div>

            <div className="insight-row mt-5">
              <div className="insight">
                <div className="i-num">{charts.scopeGames.toLocaleString()}</div>
                <p>{t("games involving California teams, every one counted in the ratings")}</p>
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
                rows={charts.gamesByType.map((g) => ({ label: t(g.type), v: g.games, c: typeColor[g.type as keyof typeof typeColor], end: `${g.games.toLocaleString()} · ${pct(g.games / charts.scopeGames)}`,
                }))}
              />
            </div>

          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Which teams are listed")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("Every team with games gets a rating. The rankings list a California team, in any league, when it has:")}</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>{t("at least {n} rated games in the last 15 months ({m} if it doesn't play in an elite league, N1, State Cup or championship)", { n: RANK_RULES.minGames, m: RANK_RULES.minGamesOther })}</li>
                <li>{t("a schedule stronger than the weakest {p}% in its age group", { p: Math.round(RANK_RULES.minSchedulePercentile * 100) })}</li>
                <li>{t("a game this season, once the season is two months old (January 1 for U15 and older, whose high school season runs in the fall)")}</li>
              </ul>
              <p>{t("Teams from other states that came to California in the last 15 months are shown as visiting teams, at their rating and without a California rank. Arizona, Colorado, Idaho, Nevada, New Mexico, Oregon, Utah and Washington teams are ranked in their own state's list: pick the state on the Rankings page.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("2026-27 age groups")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("From the 2026-27 season, youth soccer groups players by **school year** (August 1 – July 31) instead of calendar birth year. A player born from January through July plays with their birth year; a player born from August through December plays one group younger, with the next year's birthdays. Age groups move up one every August 1."))}</p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs">
                    <th><ColumnHeading label={t("Birth year")} tip={t(TIP.birthYear)} /></th>
                    <th><ColumnHeading label={t("Born Jan–Jul")} tip={t(TIP.bornEarly)} /></th>
                    <th><ColumnHeading label={t("Born Aug–Dec")} tip={t(TIP.bornLate)} /></th>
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
            <h2 className="heading-sm mb-3">{t("Predictive power")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("A rating system is only as good as its predictions. Flipping a coin picks the winner half the time; no system gets close to every game, because soccer has a lot of chance in it.")}</p>
              <p>{rich(t("To test ours, each week from November 2 to December 13, 2026 we rated teams using only games played before that Monday, then predicted that week's games involving California teams: 24,399 games. The higher-rated team won **77% of the games that weren't draws**, and about 90% when it was favored by 2 goals or more."))}</p>
              <p>{t("National events are harder, because they bring together teams from groups that rarely play each other. At the 2026 MLS NEXT Cup the league ties raised the share of winners picked in the U13/U14 Championship from 69% to 76%, and halved the average miss on the goal margin in the Homegrown brackets, from 3.9 to 1.8 goals.")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-4">{t("Coverage: California")}</h2>
            <p className="body-text mb-6">
              {rich(t("We cover **California** clubs, leagues, tournaments and showcases, split into Southern and Northern California the way its two state associations, Cal South and Cal North, run it."))}{" "}
              <Link href="/states" className="font-medium text-foreground underline underline-offset-2">{t("Browse Southern and Northern California")}</Link>{" "}
              {t("for each one's leagues, clubs and teams.")}
            </p>
            <h3 className="heading-sm mb-2">{t("Why California")}</h3>
            <ul className="body-text space-y-2 list-disc pl-5">
              <li>{rich(t("**Depth over breadth.** We'd rather cover every competitive league, club, tournament and showcase in California than rank the whole country thinly."))}</li>
              <li>{rich(t("**Every game still counts.** Games against teams from other states count in the ratings wherever they were played, so a California team's rating reflects everyone it has played."))}</li>
              <li>{rich(t("**Visiting teams are shown.** Teams from other states that came to California tournaments, showcases and league games in the last 15 months appear in the rankings, marked with their state."))}</li>
              <li>{rich(t("**More areas later.** Games from the rest of the West are already collected and rated; we'll show those areas as the site expands."))}</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
