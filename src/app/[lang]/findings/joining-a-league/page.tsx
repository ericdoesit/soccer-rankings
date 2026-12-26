import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { SectionLinks } from "@/components/about/section-links";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";
import { getAboutCharts } from "@/lib/about-charts";

export async function generateMetadata({ params }: PageProps<"/[lang]/findings/joining-a-league">) {
  const { t } = await tFor(params);
  return { title: `${t("How clubs join a league")} · Youth Soccer Rankings` };
}

export default async function JoiningPage({ params }: PageProps<"/[lang]/findings/joining-a-league">) {
  const { t } = await tFor(params);
  const charts = getAboutCharts();

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("How clubs join a league")} tail={t("and what it means for smaller programs.")}
        intro={t("Using the SoCal League as an example: what a club has to have in place before its teams can play.")}><SectionLinks here="/findings/joining-a-league" t={t} /></PageHeader>
      <div className="space-y-6">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("What a club needs to join")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>
                {t("The SoCal League's entry level, Flight 4, is described as bridging “the gap between recreational and competitive play.” Teams join through a member club rather than on their own, and every member club meets the same requirements, whatever level its teams play. The rules keep the league organized. They also ask a lot of a small program.")}
              </p>
            </div>

            <div className="insight-row mt-5">
              <div className="insight">
                <div className="i-num">8</div>
                <p>{t("teams a club needs before it can join, at any flight")}</p>
              </div>
              <div className="insight">
                <div className="i-num">$3,500</div>
                <p>{t("one-time membership fee for a new club, before any team fees")}</p>
              </div>
              <div className="insight">
                <div className="i-num">{t("6 weeks")}</div>
                <p>{t("a year to apply: new-club applications open January 15 and close February 28")}</p>
              </div>
              <div className="insight">
                <div className="i-num">0</div>
                <p>{t("guest players allowed: every player must be registered with the club through US Club Soccer")}</p>
              </div>
            </div>

            <h3 className="heading-sm pt-6 text-foreground">{t("What a member club must have")}</h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted-foreground leading-relaxed">
              <li>{rich(t("**One organization.** A single legal entity with unified leadership, finances and governance, a board of directors and a club administrator."))}</li>
              <li>{rich(t("**A technical staff.** A designated Director of Coaching and a player development program."))}</li>
              <li>{rich(t("**Its own identity.** A common club name, logo and uniform, with every team practicing and playing in the same area."))}</li>
              <li>{rich(t("**Fields every weekend.** Home fields available every Saturday and Sunday of the season, about one game-quality field for every eight teams, insured through US Club Soccer."))}</li>
              <li>{rich(t("**Players stay with one club.** Each player is registered with one US Club Soccer club, and players can move between teams only within that club. Players from any other league can't be added."))}</li>
              <li>{rich(t("**Fees for dropping a team late.** Dropping a team costs $500 after registration closes, rising to $2,000 plus the registration fee once schedules are out."))}</li>
            </ul>

            <p className="mt-5 border-l-2 border-[var(--surface-line)] pl-3 text-sm leading-relaxed text-foreground">
              <strong>{t("For community programs, the hurdle is paperwork and size, not the level of play.")}</strong>{" "}
              <span className="text-muted-foreground">
                {t("A volunteer-run program like an AYSO region can't enter a single strong team. It would first become a separate club, with eight teams, a board, a paid technical staff and its own uniform. So AYSO's competitive alliance teams play in the Coast Soccer League, which asks for Cal South membership, five teams and about $500 per team when the club provides fields. This fall AYSO's S1 Alliance has {n} teams in Coast and none in the SoCal League. The two paths rarely meet, so trying a different level often means changing clubs.", { n: charts.aysoCoastTeams })}
              </span>
            </p>
            <p className="mt-4 border-t border-[var(--surface-line)] pt-3 text-xs leading-relaxed text-muted-foreground">
              {t("Requirements are from each league's published 2026-27 rules. Team counts are from this site's data.")}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
