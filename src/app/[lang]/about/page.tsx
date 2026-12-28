import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { SectionLinks } from "@/components/about/section-links";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">) {
  const { t } = await tFor(params);
  return { title: `${t("How the ratings work")} · Youth Soccer Rankings` };
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { t } = await tFor(params);

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("How the ratings work")} tail={t("from game results.")}
        intro={t("What a rating means, how it is worked out, and how well it predicts games.")}><SectionLinks here="/about" t={t} /></PageHeader>
      <div className="space-y-6">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("How it works")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{rich(t("Youth Soccer Rankings rates competitive youth club teams in California. Each team has a rating measured in **goals**. To predict the goal difference when two teams play, subtract one team's rating from the other's."))}</p>
              <p>{t("For example, if Team A has a rating of 3.6 and Team B has a rating of 1.5, expect Team A to win by about 2 goals. Compare teams within the same age group and gender, since older age groups sit higher on the shared rating scale.")}</p>
              <p>{rich(t("**Ranks are estimates.** The small numbers beside a rank, such as 40–75, are the places the team could likely hold. We rated every team twice, each time from a random half of the games, to see how far a rating can be off. The fewer recent games a team has, the wider its range."))}</p>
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
                <li>{rich(t("**Closed leagues.** A few divisions have played fewer than three games against outsiders, so their games show the order inside the division but not how strong it is. Their starting level comes from how the same league does in other age groups and how their clubs' other teams do. Outside games then move the whole division, and from the third one on, the games decide."))}</li>
                <li>{rich(t("**Every game is treated as neutral.** Most results don't record which team was at home, so there is no home-field adjustment."))}</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Predictive power")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>{t("A rating system is only as good as its predictions. Flipping a coin picks the winner half the time; no system gets close to every game, because soccer has a lot of chance in it.")}</p>
              <p>{rich(t("To test ours, each week from November 2 to December 13, 2026 we rated teams using only games played before that Monday, then predicted that week's games involving California teams: 24,399 games. The higher-rated team won **77% of the games that weren't draws**, and about 90% when it was favored by 2 goals or more."))}</p>
              <p>{t("Win chances also count how many recent games are behind both ratings: a gap between two teams with few games counts for less.")}</p>
              <p>{t("National events are harder, because they bring together teams from groups that rarely play each other. At the 2026 MLS NEXT Cup the league ties raised the share of winners picked in the U13/U14 Championship from 69% to 76%, and halved the average miss on the goal margin in the Homegrown brackets, from 3.9 to 1.8 goals.")}</p>
              <p><Link href="/predictions#record" className="font-medium text-foreground underline underline-offset-2">{t("See how our picks did at recent events")}</Link></p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
