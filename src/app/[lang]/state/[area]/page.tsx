import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Area } from "@/lib/explore";
import { getStatePage, type StatePageLeague } from "@/lib/page-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { tFor, type T } from "@/lib/i18n";

function LeagueTable({ rows, area, t }: { rows: StatePageLeague[]; area: Area; t: T }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="px-4 py-2"><ColumnHeading label={t("Name")} tip={t(TIP.leagueName)} /></th>
          <th className="px-4 py-2 hidden sm:table-cell"><ColumnHeading label={t("Tier")} tip={t(TIP.tier)} /></th>
          <th className="px-4 py-2 text-right"><ColumnHeading label={t("{a} teams", { a: t(area.name) })} tip={t(TIP.teamCount)} /></th>
          <th className="px-4 py-2 text-right hidden sm:table-cell"><ColumnHeading label={t("Clubs")} tip={t(TIP.clubCount)} /></th>
          <th className="px-4 py-2 text-right hidden md:table-cell"><ColumnHeading label={t("Season")} tip={t(TIP.seasonOfLeague)} /></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((l) => (
          <tr key={l.slug} className="border-b last:border-b-0 border-border/50 hover:bg-muted/50 transition-colors">
            <td className="px-4 py-2.5">
              <Link href={`/league/${l.slug}?state=${area.slug}`} className="font-medium hover:text-primary transition-colors">
                {l.name}
              </Link>
            </td>
            <td className="px-4 py-2.5 hidden sm:table-cell">
              {l.tier && l.tier !== "CUP" ? <Badge variant="secondary">{l.tier}</Badge> : <span className="text-muted-foreground">—</span>}
            </td>
            <td className="px-4 py-2.5 text-right">{l.areaTeams.toLocaleString()}</td>
            <td className="px-4 py-2.5 text-right hidden sm:table-cell text-muted-foreground">{l.clubs}</td>
            <td className="px-4 py-2.5 text-right hidden md:table-cell text-muted-foreground">{l.season}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Cached after the first visit and rebuilt at most once a week (the data only changes when a new data
// release is published, which also resets the cache). Pages built on demand: none are prebuilt at deploy.
// Without this every visit, including every crawler hit, ran a function.
export const revalidate = 604800;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: PageProps<"/[lang]/state/[area]">) {
  const { t } = await tFor(params);
  const data = getStatePage((await params).area);
  return data ? { title: `${t(data.area.name)} · Youth Soccer Rankings` } : {};
}

export default async function StatePage({ params }: PageProps<"/[lang]/state/[area]">) {
  const { area: slug } = await params;
  const { t } = await tFor(params);
  // precomputed with the data build (src/lib/page-data.ts): a cold server skips the snapshot
  const data = getStatePage(slug);
  if (!data) notFound();
  const { area, leagues, clubs } = data;
  const leagueRows = leagues.filter((l) => l.kind === "league");
  const cups = leagues.filter((l) => l.kind === "cup");
  const clubRows = clubs;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="text-sm text-muted-foreground">
        <Link href="/states" className="hover:text-primary">{t("California")}</Link> / {t(area.name)}
      </p>
      <h1 className="display mt-1">{t(area.name)}</h1>
      <p className="body-text mt-1 text-muted-foreground">
        {t("{l} leagues · {c} clubs · {n} teams", { l: leagueRows.length, c: clubs.length, n: data.teams.toLocaleString() })}
      </p>

      <Card className="mt-6">
        <CardHeader><CardTitle className="heading-sm">{t("Leagues")}</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {leagueRows.length ? <LeagueTable rows={leagueRows} area={area} t={t} /> : (
            <p className="px-4 pb-4 text-sm text-muted-foreground">{t("No league schedules for {a} yet.", { a: t(area.name) })}</p>
          )}
        </CardContent>
      </Card>

      {cups.length > 0 && (
        <Card className="mt-6">
          <CardHeader><CardTitle className="heading-sm">{t("Cups")}</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto"><LeagueTable rows={cups} area={area} t={t} /></CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader><CardTitle className="heading-sm">{t("Clubs")}</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2"><ColumnHeading label={t("Club")} tip={t(TIP.club)} /></th>
                <th className="px-4 py-2 text-right"><ColumnHeading label={t("Teams")} tip={t(TIP.teamCount)} /></th>
                <th className="px-4 py-2 text-right hidden sm:table-cell"><ColumnHeading label={t("Ranked")} tip={t(TIP.rankedCount)} /></th>
                <th className="px-4 py-2 text-right hidden sm:table-cell"><ColumnHeading label={t("Best rank")} tip={t(TIP.bestRank)} /></th>
                <th className="px-4 py-2 text-right hidden md:table-cell"><ColumnHeading label={t("Leagues")} tip={t(TIP.leagueCount)} /></th>
              </tr>
            </thead>
            <tbody>
              {clubRows.map((c) => (
                <tr key={c.slug} className="border-b last:border-b-0 border-border/50 hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-2.5">
                    <Link href={`/club/${c.slug}`} className="font-medium hover:text-primary transition-colors">{c.name}</Link>
                  </td>
                  <td className="px-4 py-2.5 text-right">{c.teams}</td>
                  <td className="px-4 py-2.5 text-right hidden sm:table-cell text-muted-foreground">{c.ranked}</td>
                  <td className="px-4 py-2.5 text-right hidden sm:table-cell text-muted-foreground">{c.bestRank ? `#${c.bestRank}` : "—"}</td>
                  <td className="px-4 py-2.5 text-right hidden md:table-cell text-muted-foreground">{c.leagues}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
