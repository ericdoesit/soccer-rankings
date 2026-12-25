import Link from "next/link";
import { notFound } from "next/navigation";
import { getTournamentGames, getTeamName } from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";
import { getTournamentView } from "@/lib/tournament-view";
import { DivisionView } from "./division-view";
import { getEventAccuracy } from "@/lib/event-accuracy";
import { segment, segmentItem } from "@/lib/ui-classes";
import { tFor } from "@/lib/i18n";
import { prettyEventName } from "@/lib/event-name";

// Big leagues have 20K+ games; rendering them all produced a 32 MB page.
const PAGE_SIZE = 300;

export async function generateMetadata({ params }: PageProps<"/[lang]/tournament/[name]">) {
  return { title: `${prettyEventName(decodeURIComponent((await params).name))} · Youth Soccer Rankings` };
}

export default async function TournamentPage({ params, searchParams }: PageProps<"/[lang]/tournament/[name]">) {
  const { name } = await params;
  const l = await tFor(params);
  const { t } = l;
  const tournamentName = decodeURIComponent(name);
  const games = getTournamentGames(tournamentName);
  if (games.length === 0) notFound();

  // Default view: age groups → divisions with standings; "All games" is the plain list
  const sp = await searchParams;
  const view = sp.view === "games" ? "games" : "divisions";
  const base = `/tournament/${encodeURIComponent(tournamentName)}`;
  const tabCls = segmentItem;
  const tabs = (
    <div className={`${segment} mb-6`}>
      <Link href={base} className={tabCls(view === "divisions")}>{t("By division")}</Link>
      <Link href={`${base}?view=games`} className={tabCls(view === "games")}>{t("All games")}</Link>
    </div>
  );
  if (view === "divisions") {
    const v = getTournamentView(tournamentName);
    if (v) {
      // big leagues: show one age group at a time
      const age = typeof sp.age === "string" ? sp.age : v.games > 1500 ? v.groups[0]?.key ?? null : null;
      return <DivisionView v={v} age={age} tabs={tabs} accuracy={getEventAccuracy(tournamentName)} l={l} />;
    }
  }

  const teams = new Set<number>();
  for (const g of games) {
    teams.add(g.team1Id);
    teams.add(g.team2Id);
  }

  const pageCount = Math.ceil(games.length / PAGE_SIZE);
  const requested = Number(sp.page);
  const page = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), pageCount) : 1;
  const pageGames = games.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageHref = (p: number) => `${base}?view=games&page=${p}`;

  // Group by date
  const byDate = new Map<string, typeof games>();
  for (const g of pageGames) {
    const date = g.date || t("Unknown");
    const existing = byDate.get(date) || [];
    existing.push(g);
    byDate.set(date, existing);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="display mb-2">{prettyEventName(tournamentName)}</h1>
      {tabs}
      <div className="flex gap-4 mb-8">
        <span className="lowbrow">{t("{n} games", { n: games.length })}</span>
        <span className="lowbrow">{t("{n} teams", { n: teams.size })}</span>
        {pageCount > 1 && (
          <span className="lowbrow">{t("page {a} of {b}", { a: page, b: pageCount })}</span>
        )}
      </div>

      {Array.from(byDate.entries()).map(([date, dateGames]) => (
        <div key={date} className="mb-6">
          <p className="lowbrow mb-3">{date}</p>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-border/50">
                {dateGames.map((game) => (
                  <Link
                    key={game.id}
                    href={`/match/${game.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm truncate ${
                          game.team1Score > game.team2Score
                            ? "font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {getTeamName(game.team1Id)}
                      </p>
                      <p
                        className={`text-sm truncate ${
                          game.team2Score > game.team1Score
                            ? "font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {getTeamName(game.team2Id)}
                      </p>
                    </div>
                    <div className="ml-4 text-right">
                      <p
                        className={`text-sm ${
                          game.team1Score > game.team2Score
                            ? "font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {game.team1Score}
                      </p>
                      <p
                        className={`text-sm ${
                          game.team2Score > game.team1Score
                            ? "font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {game.team2Score}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ))}

      {pageCount > 1 && (
        <nav className="flex items-center justify-between mt-8" aria-label={t("Pages")}>
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="text-sm text-primary hover:underline">&larr; {t("Newer games")}</Link>
          ) : <span />}
          <span className="lowbrow">{t("page {a} of {b}", { a: page, b: pageCount })}</span>
          {page < pageCount ? (
            <Link href={pageHref(page + 1)} className="text-sm text-primary hover:underline">{t("Older games")} &rarr;</Link>
          ) : <span />}
        </nav>
      )}
    </div>
  );
}
