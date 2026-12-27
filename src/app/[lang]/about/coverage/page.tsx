import { StatCards } from "@/components/stat-cards";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { SectionLinks } from "@/components/about/section-links";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";
import { getCoverage, getStats, RANK_RULES } from "@/lib/data";
import { getAboutCharts } from "@/lib/about-charts";
import { HBars } from "@/components/about/charts";

export async function generateMetadata({ params }: PageProps<"/[lang]/about/coverage">) {
  const { t } = await tFor(params);
  return { title: `${t("Teams and games we count")} · Youth Soccer Rankings` };
}

export default async function CoveragePage({ params }: PageProps<"/[lang]/about/coverage">) {
  const { t } = await tFor(params);
  const stats = getStats();
  const charts = getAboutCharts();
  const { CAS: south = 0, CAN: north = 0 } = getCoverage().states;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const typeColor = { "Elite & national leagues": "red", "State & local leagues": "blue", "Tournaments & showcases": "gold", "State Cups & championships": "green" } as const;

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("Teams and games we count")} tail={t("across California.")}
        intro={t("Which games go into the ratings, which teams are listed, and the area we cover.")}><SectionLinks here="/about/coverage" t={t} /></PageHeader>
      <div className="space-y-6">
        <StatCards stats={[
          { value: charts.scopeGames.toLocaleString(), label: t("games counted"), detail: t("Every game we have with a California team in it.") },
          { value: charts.competitions.toLocaleString(), label: t("competitions"), detail: t("The leagues, tournaments, showcases and cups those games come from.") },
          { value: (south + north).toLocaleString(), label: t("California teams ranked"),
            detail: t("{s} in Southern California and {n} in Northern California.", { s: south.toLocaleString(), n: north.toLocaleString() }) },
        ]} />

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
              <p>{t("We leave out recreational programs: in-house town and parish leagues, AYSO's regular season, and the recreation tiers of larger leagues. Their teams aren't picked by tryout, so their games would distort the ratings of competitive teams. A few examples we don't count: Mother Lode Youth Soccer League, Capital Soccer Alliance, and the NorCal Super Rec League and Cup. AYSO teams that play in competitive leagues or open tournaments, such as S1 Alliance and AYSO United, do count.")}</p>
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
