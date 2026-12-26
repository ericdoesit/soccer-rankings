import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { SectionLinks } from "@/components/about/section-links";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";
import { getAboutCharts, getLeagueRanges } from "@/lib/about-charts";

const PITFALLS = "https://pitfalls-on-the-pathway.vercel.app/";
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

export async function generateMetadata({ params }: PageProps<"/[lang]/findings/us-system">) {
  const { t } = await tFor(params);
  return { title: `${t("Finding your way in US soccer")} · Youth Soccer Rankings` };
}

export default async function SystemPage({ params }: PageProps<"/[lang]/findings/us-system">) {
  const { t } = await tFor(params);
  const charts = getAboutCharts();
  const ranges = getLeagueRanges();
  // headline numbers: U15 boys, MLS NEXT HD (the thinnest-linked elite league)
  const hd = ranges?.ranges["U15|Boys"]?.["MLS NEXT HD"];
  const hdEvent = ranges?.events.map((e) => ({ event: e.event, d: e.shifts["U15|Boys"]?.["MLS NEXT HD"] ?? 0 }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  // share of U15 boys N1 + Elite Academy teams rated at or above the median MLS NEXT HD team
  const u15 = charts.socal["U15|Boys"] ?? {};
  const hdMed = u15["MLS NEXT HD"]?.length ? median(u15["MLS NEXT HD"]) : null;
  const below = [...(u15["N1"] ?? []), ...(u15["EA"] ?? [])];
  const atHd = hdMed === null ? 0 : below.filter((r) => r >= hdMed).length;
  const share = below.length ? atHd / below.length : 0;


  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("Finding your way in US soccer")} tail={t("together.")}
        intro={t("We're in this system too, trying to find our way through it. This is what we've learned so far, and some questions that may help you.")}><SectionLinks here="/findings/us-system" t={t} /></PageHeader>
      <div className="space-y-6">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("Questions worth asking a club")}</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>{t("Who will coach my child's team, and how many hours a week will they train?")}</li>
              <li>{t("What does the whole year cost, with travel, uniforms and tournaments?")}</li>
              <li>{t("What does this team get for its fee, compared with the club's first team?")}</li>
              <li>{t("Which teams will we play, and how far will we travel?")}</li>
              <li>{t("How and when can players move between teams?")}</li>
            </ul>
            <p className="mt-4 text-sm text-muted-foreground"><Link href="/rankings" className="font-medium text-foreground underline underline-offset-2">{t("Look up any team's rating and results")}</Link>{" "}{t("to see the level it plays at, whatever league it's in.")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("What we've learned so far")}</h2>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>
                {t("Our ratings measure teams, not the system around them. Read next to")}{" "}
                <a href={PITFALLS} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                  Pitfalls on the Pathway
                </a>
                {t(", which looks at costs and the road to the pros, they suggest that where a player ends up often depends on cost, paperwork and location as well as on how they play. Most coaches, clubs and leagues are working within the same setup that families are.")}
              </p>
              <p className="border-l-2 border-[var(--surface-line)] pl-3 text-foreground">
                <strong>{t("From college to MLS, many top teams are built by recruiting.")}</strong>{" "}
                <span className="text-muted-foreground">
                  {t("MLS fills 59% of its roster spots with foreign players and signs about 345 players from abroad a year, against 75 Homegrowns. D1 men's rosters hold 30–35% international players and fill 25–30% of spots from the transfer portal. That leaves fewer places for players coming up through youth clubs here.")}
                </span>
              </p>
              <h3 className="heading-sm pt-2 text-foreground">{t("Why it can be hard to find your way")}</h3>
              <ul className="list-disc space-y-2 pl-5">
                <li>{rich(t("**Youth soccer here runs mostly on family fees.** In much of Europe, clubs are member-run and often play on public fields, and federation rules send money back to the clubs that develop players. Here a club that develops a player earns almost nothing when that player moves on, so fees pay for most of it."))}</li>
                <li>{rich(t("**A league's name isn't a full guide to a team's level.** MLS NEXT, ECNL, Elite Academy and N1 are memberships clubs apply and pay for, without promotion or relegation. On results, the top three levels of the pyramid overlap: {p}% of Southern California's U15 boys N1 and Elite Academy teams rate as high as a typical MLS NEXT Homegrown team.", { p: Math.round(share * 100) }))}</li>
                <li>{rich(t("**Leagues rarely play each other.**"))}{" "}{hd ? t("U15 MLS NEXT Homegrown teams have only {n} games against other leagues", { n: hd.crossGames }) : t("MLS NEXT Homegrown teams play very few games against other leagues")}{hdEvent && Math.abs(hdEvent.d) >= 0.3 ? t(", and dropping one event ({e}) moves the league's measured level by {g} goals", { e: hdEvent.event, g: Math.abs(hdEvent.d).toFixed(1) }) : ""}. {t("That makes it hard for anyone, the leagues included, to say with confidence which one is strongest.")}</li>
                <li>{rich(t("**Cost comes up early.** Club soccer costs about $3,000–$4,000 a year in a regional league and $5,000–$15,000 at independent MLS NEXT clubs. Households under $50K are roughly 40% of US families but under 8% of club parents."))}</li>
                <li>{rich(t("**Paying for this level is unusual elsewhere.** In England, Spain, Germany and Brazil, training at this intensity is free once a pro club selects a player, or costs a few hundred euros at a community club. US clubs rely on fees, which encourages more teams, flights and tournaments. Second and third teams often pay the same fee as the first team and help support it."))}</li>
                <li>{rich(t("**The people choosing players often aren't the ones who trained them.** College coaches and MLS academy directors meet players at showcases and tryouts. MLS academies are free and sign their best players directly as Homegrowns, with two roster spots per MLS team reserved for them. Families at the 122 independent MLS NEXT clubs pay for a road that leads mostly to the draft, after those signings are made."))}</li>
                <li>{rich(t("**The timing is different here.** Elsewhere, professional selection typically happens at 15–17, and the best players debut at 18–20. Here much of it happens at college recruiting showcases and in college itself, after that window."))}</li>
                <li>{rich(t("**College is a smaller road to MLS than many families expect.** MLS takes about 82 draft picks a year, against about 345 signings from abroad and 75 Homegrowns. 79% of the 2020–25 draft picks were off MLS rosters by 2026, and the median player still there earns $113K. College can still be a great goal in its own right. Recruiting runs mostly through club showcases rather than high school soccer."))}</li>
                <li>{rich(t("**MLS is set up differently from most leagues.** It is organized as a single company: investor-operators own the right to run a team, players sign with the league, the league sets the salary budget, and no team can be relegated. Many independent clubs in Europe and South America need to develop and sell players to survive. MLS teams feel less of that pressure."))}</li>
                <li>{rich(t("**Without relegation, interest comes from other places.** Open leagues get their stakes from the table: relegation, promotion and qualification make every position matter. A closed league leans more on star signings, playoffs and expansion. In MLS, the 73 Designated Players, 6.6% of the league, earn 31% of all pay; the median one earns $2.6M against $304K for everyone else."))}</li>
                <li>{rich(t("**Other countries are working on this too.** Premier League academies are often criticized for not leading to their own first teams, and in 2026 a top 16-year-old left Manchester United for Real Madrid, citing a clearer route to the first team. One difference is who pays: English academies are free, and the club that developed a player has legal claims when they leave."))}</li>
                <li>{rich(t("**Good coaching is hard to see from outside.** A club's coaches predict a player's development better than its league, tier or fee, so families are often left to go by badge and price."))}</li>
                <li>{rich(t("**Where you live matters.** Scouts concentrate in a few markets and national events, so strong players in smaller markets can be missed, and strong teams often have to fly to play each other."))}</li>
              </ul>
              <h3 className="heading-sm pt-2 text-foreground">{t("Ideas that could help")}</h3>
              <ul className="list-disc space-y-2 pl-5">
                <li>{rich(t("**Let results move teams.** Promotion and relegation between the top of N1 and Elite Academy and the bottom of ECNL and MLS NEXT, region by region, even one place a season."))}</li>
                <li>{rich(t("**An open regional cup at every age.** Every league enters and it is played locally, creating the cross-league games the system lacks at a fraction of the cost of travel showcases."))}</li>
                <li>{rich(t("**Reward the club that developed the player.** Apply training compensation and solidarity payments between US clubs, so an MLS contract or transfer also rewards the $2,000 club that taught the player."))}</li>
                <li>{rich(t("**Make the top level free for selected players**, as it is in many other countries, funded by pro clubs, the federation and development payments, so cost isn't what decides who reaches it."))}</li>
                <li>{rich(t("**Separate the pro track from the college track by 15–17.** Identify and contract professional prospects at the ages the rest of the world does, and treat college as an education route rather than the main sorting point for pros."))}</li>
                <li>{rich(t("**Open, cheap scouting.** Regional talent-ID days open to any team's players, steered by where strong teams actually are rather than by league badges, so regional standouts are seen."))}</li>
                <li>{rich(t("**Make coaching visible.** Publish coach licenses, training hours and what each team in a club receives, and price lower teams for what they get."))}</li>
                <li>{rich(t("**Rate everyone on one scale.** A common rating across all leagues, with how well tested each rating is. That is what this site tries to do."))}</li>
              </ul>
            </div>
            <p className="mt-4 border-t border-[var(--surface-line)] pt-3 text-xs leading-relaxed text-muted-foreground">
              {t("Cost, income, MLS salary, draft and transfer figures are from")}{" "}
              <a href={PITFALLS} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Pitfalls on the Pathway</a>{" "}
              {t("(MLSPA 2026 salary guide, MLS SuperDraft 2020–25, Transfermarkt, NCAA, Aspen Institute and its own family survey), where each is sourced. League overlap and cross-league figures are from this site's ratings. The ages of professional filtering elsewhere are typical, not fixed, and vary by country and club.")}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
