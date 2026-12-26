import Link from "next/link";
import { notFound } from "next/navigation";
import { getTournamentGames, getTeamName } from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";
import { getTournamentView } from "@/lib/tournament-view";
import { DivisionView } from "./division-view";
import { ClubView } from "./club-view";
import { CLUB_FIRST_TEAMS } from "@/lib/event-clubs";
import { formatDates } from "@/lib/events";
import { EventAccuracyPanel } from "@/components/tournament/event-accuracy";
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

  // A large event opens on the club list; a small one on its divisions. "All games" is the plain list.
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const v = getTournamentView(tournamentName);
  const accuracy = v ? getEventAccuracy(tournamentName) : null;
  const asked = one("view");
  const view = !v || asked === "games" ? "games"
    : asked === "ratings" && accuracy ? "ratings"
    : asked === "clubs" || asked === "divisions" ? asked
    : one("club") ? "clubs"
    : one("age") || v.teams < CLUB_FIRST_TEAMS ? "divisions" : "clubs";
  const base = `/tournament/${encodeURIComponent(tournamentName)}`;
  const tabs = v && (
    <div className="mb-8 max-w-full overflow-x-auto [scrollbar-width:none]">
      <div className={`${segment} whitespace-nowrap`}>
        <Link href={`${base}?view=clubs`} className={segmentItem(view === "clubs")}>{t("By club")}</Link>
        <Link href={`${base}?view=divisions`} className={segmentItem(view === "divisions")}>{t("By division")}</Link>
        <Link href={`${base}?view=games`} className={segmentItem(view === "games")}>{t("All games")}</Link>
        {accuracy && <Link href={`${base}?view=ratings`} className={segmentItem(view === "ratings")}>{t("Predictions")}</Link>}
      </div>
    </div>
  );
  if (v && view !== "games") {
    // by division, a big event shows one age group at a time
    const age = one("age") ?? (view === "divisions" && v.games > 1500 ? v.groups[0]?.key ?? null : null);
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="display mb-2">{v.name.trim()}</h1>
        <p className="lowbrow mb-4">
          {formatDates(v.start, v.end, l.lang)} · {t("{n} games", { n: v.games.toLocaleString() })} · {t("{n} teams", { n: v.teams.toLocaleString() })} ·{" "}
          {t("{n} divisions", { n: v.groups.reduce((n, g) => n + g.divisions.length, 0) })}
        </p>
        {tabs}
        {view === "clubs" ? <ClubView v={v} club={one("club")} age={age} l={l} />
          : view === "ratings" && accuracy ? <EventAccuracyPanel a={accuracy} l={l} />
          : <DivisionView v={v} age={age} graded={Boolean(accuracy)} l={l} />}
      </div>
    );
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
