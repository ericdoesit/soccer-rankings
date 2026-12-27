import { ColumnHeading } from "@/components/column-heading";
import { StatCards } from "@/components/stat-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LeagueTiers, TierCell } from "@/lib/league-rankings";
import type { T } from "@/lib/i18n";

const GROUPS = ["Gold", "Navy", "White"];
/** one decimal, without "-0.0" */
const rating = (v: number) => (Math.round(v * 10) / 10 || 0).toFixed(1);

function Cell({ cell, t, strong, span }: { cell?: TierCell; t: T; strong?: boolean; span?: number }) {
  return (
    <td className="px-1.5 py-2 text-right tabular-nums" colSpan={span}>
      {cell ? (
        <>
          <span className={strong ? "block font-medium" : "block"}>{rating(cell.median)}</span>
          <span className="block text-xs text-muted-foreground sm:hidden" aria-label={t("{n} teams", { n: cell.teams })}>({cell.teams})</span>
          <span className="hidden text-xs text-muted-foreground sm:block">{t("{n} teams", { n: cell.teams })}</span>
        </>
      ) : <span className="text-muted-foreground">—</span>}
    </td>
  );
}

/** Tiers inside a league (SoCal N1): how far apart Premier 1 and Premier 2 are, by age group. */
export function LeagueTierSection({ tiers, t }: { tiers: LeagueTiers; t: T }) {
  const share = Math.round((tiers.secondAbove / tiers.secondTeams) * 100);
  const compared = tiers.rows.filter((r) => r.second.length).length;
  return (
    <section className="mt-6 space-y-4" id="tiers">
      <div>
        <h2 className="heading-sm">{t("Premier 1 and Premier 2")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {t("SoCal runs N1 in two tiers. Premier 1 is the top tier, and its winner in each age group qualifies for the regional playoffs. Gold, Navy and White are parallel groups in Premier 2, and their winners can still get there through SoCal's own N1 playoff.")}
        </p>
      </div>
      <StatCards stats={[
        { value: t("{a} of {b}", { a: tiers.secondBelow, b: tiers.secondGroups }), label: t("Premier 2 groups rated lower"),
          detail: t("In almost every age group, the typical Premier 2 team is rated below the typical Premier 1 team.") },
        { value: tiers.gap.toFixed(1), label: t("Goals between the tiers"),
          detail: t("The usual gap between a typical Premier 1 team and a typical Premier 2 team, across {n} age groups.", { n: compared }) },
        { value: `${share}%`, label: t("Premier 2 teams above that line"),
          detail: t("{a} of {b} Premier 2 teams are rated at or above the typical Premier 1 team in their age group.", { a: tiers.secondAbove, b: tiers.secondTeams }) },
      ]} />
      <Card>
        <CardHeader>
          <CardTitle className="heading-sm">{t("Typical rating by tier")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("The middle team's rating in each group. Age groups are the league's own. Ratings use all of a team's games, not just league games.")}
          </p>
        </CardHeader>
        <CardContent className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
          {(["Boys", "Girls"] as const).map((gender) => (
            <table key={gender} className="w-full table-fixed self-start text-sm" data-no-sort>
              <caption className="pb-2 text-left font-medium">{t(gender)}</caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="w-12 py-2 text-left font-normal">{t("Age")}</th>
                  <th className="px-1.5 py-2 text-right font-normal"><ColumnHeading label="Premier 1" tip={t("The top tier.")} /></th>
                  {GROUPS.map((g) => (
                    <th key={g} className="px-1.5 py-2 text-right font-normal"><ColumnHeading label={g} tip={t("A Premier 2 group.")} /></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tiers.rows.filter((r) => r.gender === gender).map((r) => {
                  const single = r.second.find((c) => !c.name);
                  return (
                    <tr key={r.age} className="border-b border-border/50 align-top last:border-b-0">
                      <td className="py-2">{r.age}</td>
                      <Cell cell={r.top} t={t} strong />
                      {single ? (
                        <td className="px-1.5 py-2 text-right tabular-nums" colSpan={GROUPS.length}>
                          <span className="block">{rating(single.median)}</span>
                          <span className="block text-xs text-muted-foreground">{t("{n} teams in one Premier 2 group", { n: single.teams })}</span>
                        </td>
                      ) : GROUPS.map((g) => <Cell key={g} cell={r.second.find((c) => c.name === g)} t={t} />)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}
