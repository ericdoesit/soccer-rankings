import Link from "next/link";
import { ColumnHeading } from "@/components/column-heading";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAllEventAccuracy } from "@/lib/event-accuracy";
import { TIP } from "@/lib/heading-tips";
import type { T } from "@/lib/i18n";
import type { MlsNationalRow } from "@/lib/mlsnext";

const pct = (x: number) => `${Math.round(100 * x)}%`;

/** Every rated team of one MLS NEXT division and age in the country, on the site's ratings. */
export function NationalRankings({ rows, title, t }: { rows: MlsNationalRow[]; title: string; t: T }) {
  // how far to trust places between conferences: the Fest is where they meet
  const fest = getAllEventAccuracy().find((e) => e.name === "MLS NEXT Fest 2026")?.overall;
  return (
    <>
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {t("Places between conferences are less certain than places within one, because teams from different conferences rarely meet.")}
        {fest && fest.decided > 0 && <> {t("At MLS NEXT Fest 2026, where they do, the higher-rated team won {a} of games with a winner; the ratings expected {b}.", { a: pct(fest.favWon / fest.decided), b: pct(fest.expFavWon / fest.decided) })}</>}
      </p>
      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3">
          <CardTitle className="heading-sm">{title}</CardTitle>
          <p className="text-xs text-muted-foreground">{t("{n} teams with at least 8 games in the last 15 months.", { n: rows.length })}</p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full table-fixed text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="w-12 px-4 py-2 text-left"><ColumnHeading label="#" tip={t("Rank among all teams of this division and age in the country: the highest rating is first.")} /></th>
                <th className="px-2 py-2 text-left"><ColumnHeading label={t("Team")} tip={t(TIP.team)} /></th>
                <th className="hidden w-56 px-2 py-2 text-left md:table-cell"><ColumnHeading label={t("Conference")} tip={t("The conference the team plays its league games in.")} /></th>
                <th className="hidden w-20 px-2 py-2 text-left sm:table-cell"><ColumnHeading label={t("State")} tip={t("The state or province the club is from. A dash means we haven't confirmed it yet.")} /></th>
                <th className="w-28 px-2 py-2 text-right"><ColumnHeading label={t("Rating")} tip={t(TIP.rating)} /></th>
                <th className="hidden w-24 px-2 py-2 text-right sm:table-cell"><ColumnHeading label={t("WLD")} tip={t(TIP.wldRating)} /></th>
                <th className="hidden w-16 px-4 py-2 text-right sm:table-cell"><ColumnHeading label={t("GP")} tip={t(TIP.gp)} /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.teamId} className="border-b border-border/50 last:border-0">
                  <td className="px-4 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-2 py-2">
                    <Link href={`/team/${r.teamId}`} className="font-medium hover:text-primary">{r.club}</Link>
                    <div className="mt-0.5 text-xs text-muted-foreground tabular-nums sm:hidden">{r.state ? `${r.state} · ` : ""}{r.w}-{r.l}-{r.d}</div>
                  </td>
                  <td className="hidden px-2 py-2 text-muted-foreground md:table-cell">{r.conference ?? t("MLS academy schedule")}</td>
                  <td className="hidden px-2 py-2 text-muted-foreground sm:table-cell">{r.state ?? "—"}</td>
                  <td className="px-2 py-2 text-right font-semibold tabular-nums">{r.rating.toFixed(1)}</td>
                  <td className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{r.w}-{r.l}-{r.d}</td>
                  <td className="hidden px-4 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{r.gp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}
