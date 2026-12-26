import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { SectionLinks } from "@/components/about/section-links";
import { tFor } from "@/lib/i18n";
import { rich } from "@/lib/i18n/rich";
import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";

/** 2026-27 season: school-year age groups (Aug 1 – Jul 31); U## = 2027 − school birth year */
const SEASON_END = 2027;
const format = (u: number) => (u >= 13 ? "11v11" : u >= 11 ? "9v9" : u >= 9 ? "7v7" : "4v4 / 5v5");

export async function generateMetadata({ params }: PageProps<"/[lang]/about/age-groups">) {
  const { t } = await tFor(params);
  return { title: `${t("Age groups")} · Youth Soccer Rankings` };
}

export default async function AgeGroupsPage({ params }: PageProps<"/[lang]/about/age-groups">) {
  const { t } = await tFor(params);
  const ageRows = Array.from({ length: 14 }, (_, i) => 2008 + i).map((by) => ({
    by,
    early: SEASON_END - by,      // born Jan–Jul: school year that ends in their birth year
    late: SEASON_END - by - 1,   // born Aug–Dec: school year that ends the following year
  }));

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("Age groups")} tail={t("for the 2026-27 season.")}
        intro={t("Find the age group a player is in, by birth month and year.")}><SectionLinks here="/about/age-groups" t={t} /></PageHeader>
      <div className="space-y-6">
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
      </div>
    </div>
  );
}
