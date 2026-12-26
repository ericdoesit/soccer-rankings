import type { Metadata } from "next";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getAboutCharts, getLeagueRanges, SOCAL_LEAGUE_ORDER } from "@/lib/about-charts";
import { LeagueOverlap, LeagueRanges } from "@/components/about/charts";
import { Pyramid } from "@/components/about/pyramid";
import { tFor } from "@/lib/i18n";
import { SectionLinks } from "@/components/about/section-links";

export async function generateMetadata({ params }: PageProps<"/[lang]/findings">): Promise<Metadata> {
  const { t } = await tFor(params);
  return {
    title: `${t("Findings")} · Youth Soccer Rankings`,
    description: t("What the ratings show about youth soccer leagues in California."),
  };
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

export default async function FindingsPage({ params }: PageProps<"/[lang]/findings">) {
  const { t } = await tFor(params);
  const charts = getAboutCharts();
  const ranges = getLeagueRanges();
  // SoCal League: first-team flights only (F2–F4 are development teams), as in the pyramid key
  const shownLeagues = SOCAL_LEAGUE_ORDER.filter((l) => !/^SoCal F[2-4]$/.test(l));
  // headline numbers: U15 boys, MLS NEXT HD (the thinnest-linked elite league)
  const hd = ranges?.ranges["U15|Boys"]?.["MLS NEXT HD"];
  const hdEvent = ranges?.events.map((e) => ({ event: e.event, d: e.shifts["U15|Boys"]?.["MLS NEXT HD"] ?? 0 }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  const mostLinked = ranges ? Object.entries(ranges.ranges["U15|Boys"] ?? {}).filter(([l]) => shownLeagues.includes(l))
    .sort((a, b) => b[1].crossGames - a[1].crossGames)[0] : undefined;
  // share of U15 boys N1 + Elite Academy teams rated at or above the median MLS NEXT HD team
  const u15 = charts.socal["U15|Boys"] ?? {};
  const hdMed = u15["MLS NEXT HD"]?.length ? median(u15["MLS NEXT HD"]) : null;
  const below = [...(u15["N1"] ?? []), ...(u15["EA"] ?? [])];
  const atHd = hdMed === null ? 0 : below.filter((r) => r >= hdMed).length;
  const share = below.length ? atHd / below.length : 0;

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("How leagues compare")} tail={t("when every team is on one scale.")}
        intro={t("League names can be hard to tell apart from the sideline. We rate every team on one scale, so families and coaches can see where the leagues overlap.")}><SectionLinks here="/findings" t={t} /></PageHeader>

      <div className="space-y-6">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("In short")}</h2>
            <div className="insight-row">
              {below.length > 0 && hdMed !== null && (
                <div className="insight">
                  <div className="i-num">{Math.round(share * 100)}%</div>
                  <p>{t("of Southern California's U15 boys N1 and Elite Academy teams rate at or above the typical MLS NEXT Homegrown team")}</p>
                </div>
              )}
              {hd && (
                <div className="insight">
                  <div className="i-num">{hd.crossGames}</div>
                  <p>{t("games tie U15 MLS NEXT Homegrown teams to other leagues")}{mostLinked ? t(", against {n} for {l}", { n: mostLinked[1].crossGames, l: mostLinked[0] }) : ""}</p>
                </div>
              )}
              {hdEvent && Math.abs(hdEvent.d) >= 0.3 && (
                <div className="insight">
                  <div className="i-num">{hdEvent.d > 0 ? "+" : "−"}{Math.abs(hdEvent.d).toFixed(1)}</div>
                  <p>{t("goals MLS NEXT Homegrown's U15 level moves without one event ({e})", { e: hdEvent.event })}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("The pyramid against the results")}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("Leagues are usually drawn as a pyramid, each level a step up from the one below. Our ratings test that order with results: where the medians fall and how much the leagues overlap.")}
            </p>
            <div className="mt-10">
              <Pyramid groups={charts.socal} t={t} />
            </div>

            <div className="mt-10">
              <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
                {t("The curves overlap: the best teams in a lower league are stronger than typical teams a tier up, which is why we rate teams, not leagues. The pyramid levels (L1–L5) rank a league's access to the pro pathway, not the strength of its teams: on results, levels 1 to 3 overlap. Hover or tap the chart for team counts.")}
              </p>
              {/* SoCal League: first-team flights only (F2–F4 are development teams), as in the pyramid key */}
              <LeagueOverlap groups={charts.socal} order={shownLeagues} />
            </div>
          </CardContent>
        </Card>

        {ranges && hd && (
          <Card>
            <CardContent>
              <h2 className="heading-sm mb-3">{t("How we compare leagues")}</h2>
              <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                <p>
                  {t("Games inside a league only put its teams in order. If every team in a league drew with every other, we would learn that they are equal, not how good they are.")}
                </p>
                <p>
                  {t("A league's level comes from games against other leagues: tournaments, showcases, State Cups and friendlies, and chains of results (if A beats B and B beats C, A sits above C). The best teams meeting each other is enough, because each team's league games already place it among its league-mates.")}
                </p>
                <p>
                  {t("Those games are few and uneven, so we test how firm each league's level is. We re-run the full ratings {n} times, each time reshuffling which games between leagues count, and we leave out each league's biggest connecting tournament, one at a time.", { n: ranges.replicates })}
                </p>
              </div>

              <div className="insight-row mt-5">
                <div className="insight">
                  <div className="i-num">{hd.crossGames}</div>
                  <p>{t("games tie U15 MLS NEXT Homegrown teams to other leagues")}{mostLinked ? ` (${mostLinked[0]}: ${mostLinked[1].crossGames})` : ""}</p>
                </div>
                <div className="insight">
                  <div className="i-num">{hd.lo.toFixed(1)}–{hd.hi.toFixed(1)}</div>
                  <p>{t("where U15 MLS NEXT Homegrown's median of {m} landed in 80% of the re-runs", { m: hd.median.toFixed(1) })}</p>
                </div>
                {hdEvent && Math.abs(hdEvent.d) >= 0.3 && (
                  <div className="insight">
                    <div className="i-num">{hdEvent.d > 0 ? "+" : "−"}{Math.abs(hdEvent.d).toFixed(1)}</div>
                    <p>{t("goals U15 MLS NEXT Homegrown moves without one event: {e}", { e: hdEvent.event })}</p>
                  </div>
                )}
              </div>

              <div className="mt-10">
                <LeagueRanges groups={ranges.ranges} events={ranges.events} leagues={shownLeagues} replicates={ranges.replicates} />
              </div>
              <p className="mt-4 border-t border-[var(--surface-line)] pt-3 text-xs leading-relaxed text-muted-foreground">
                {t("The ranges show how much each level depends on which games happened to be played. They can't catch games that misrepresent a team, such as a preseason showcase where teams rotate players. That is what the one-event test is for. Recomputed with each data refresh ({d}).", { d: ranges.builtAt.slice(0, 10) })}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
