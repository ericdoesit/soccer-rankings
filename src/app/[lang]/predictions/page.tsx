import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { TeamFinder } from "@/components/team-finder";
import { getFinderClubs } from "@/lib/team-plan";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { MatchupList } from "@/components/matchup-list";
import { PairedBars } from "@/components/about/charts";
import { getHighlights } from "@/lib/prediction-highlights";
import { getUpcomingEvents, formatDates } from "@/lib/events";
import { getAllEventAccuracy } from "@/lib/event-accuracy";
import { getHomeHighlights } from "@/lib/home-highlights";
import { getMlsPredictions } from "@/lib/mlsnext";
import { prettyEventName } from "@/lib/event-name";
import { chip } from "@/lib/ui-classes";
import { tFor, numberLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/predictions">): Promise<Metadata> {
  const { t } = await tFor(params);
  return { title: `${t("Predictions")} · Youth Soccer Rankings`, description: t("Our picks for the games ahead, and how our past picks did.") };
}

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "—");

/** Find your team, what's coming up, and how past picks did. */
export default async function PredictionsPage({ params }: PageProps<"/[lang]/predictions">) {
  const { t, lang } = await tFor(params);
  const n = (x: number) => x.toLocaleString(numberLocale(lang));
  const today = new Date().toISOString().slice(0, 10);
  const { events } = getHighlights();
  const upcoming = getUpcomingEvents().events;
  const ahead = events.flatMap((e) => { const ev = upcoming.find((x) => x.id === e.id); return ev && e.matchups.length ? [{ ...e, ev }] : []; });
  const waiting = upcoming.filter((e) => e.start >= today && !(e.scheduled ?? 0) && !e.predictions).slice(0, 5);
  const record = getHomeHighlights();
  const season = getMlsPredictions()?.score;
  const graded = getAllEventAccuracy().filter((e) => e.overall.decided >= 100).sort((a, b) => b.end.localeCompare(a.end)).slice(0, 10);

  return (
    <div className={PAGE_WRAP}>
      <PageHeader title={t("Predictions")} tail={t("for the games ahead.")}
        intro={t("Find your team to see who it plays next and how likely it is to win. If we don't have its schedule yet, pick any opponent.")}>
        <div className="flex flex-wrap gap-2">
          <a href="#team" className={chip(false)}>{t("Find your team")}</a>
          <a href="#events" className={chip(false)}>{t("Coming events")}</a>
          <a href="#record" className={chip(false)}>{t("How we've done")}</a>
        </div>
      </PageHeader>

      <section id="team" className="mb-16 min-h-40 scroll-mt-24">
        <Suspense fallback={<p className="heading">{t("Find your team")}</p>}><TeamFinder clubs={getFinderClubs()} /></Suspense>
      </section>

      <section id="events" className="mb-16 scroll-mt-24">
        <h2 className="heading mb-6">{t("Coming events")}</h2>
        {ahead.map(({ ev, games, matchups }) => (
          <div key={ev.id} className="mb-10">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="heading-sm"><Link href={`/events/${ev.id}`} className="hover:text-primary">{prettyEventName(ev.name)}</Link></h3>
                <p className="mt-1 text-xs text-muted-foreground">{formatDates(ev.start, ev.end, lang)} · {t("{n} games", { n: n(games) })}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/events/${ev.id}?view=clubs`} className={chip(false)}>{t("Find your club")}</Link>
                <Link href={`/events/${ev.id}?view=predictions`} className={chip(true)}>{t("Favorite in every group")}</Link>
              </div>
            </div>
            <MatchupList games={matchups} t={t} lang={lang} />
          </div>
        ))}
        {!ahead.length && <p className="mb-8 text-sm text-muted-foreground">{t("No event has a schedule out right now.")}</p>}
        {waiting.length > 0 && (
          <div className="surface p-6">
            <h3 className="heading-sm">{t("Schedule not out yet")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("Predictions appear here once the organizer publishes the games.")}</p>
            <ul className="mt-3">
              {waiting.map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border/50 py-2.5 text-sm">
                  <span className="font-medium">{prettyEventName(e.name)}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatDates(e.start, e.end, lang)}{e.city ? ` · ${e.city}, ${e.state}` : ""}</span>
                </li>
              ))}
            </ul>
            <Link href="/events" className="mt-3 inline-block text-xs text-primary hover:underline">{t("All upcoming events")}</Link>
          </div>
        )}
      </section>

      <section id="record" className="scroll-mt-24">
        <h2 className="heading mb-3">{t("How we've done")}</h2>
        <p className="mb-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("After each event we grade every pick, using ratings from before it began. We miss plenty: soccer is close, and the better team often doesn't win.")}
        </p>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="surface min-w-0 p-6">
            {record.tournaments && (
              <p className="mb-6 flex flex-col gap-1"><span className="stat-number">{pct(record.tournaments.favWon, record.tournaments.decided)}</span>
                <span className="text-sm text-muted-foreground">{t("of games with a winner went to our favorite, across {n} events", { n: record.tournaments.events })}</span></p>
            )}
            {season && (
              <p className="mb-6 flex flex-col gap-1"><span className="stat-number">{pct(season.correct, season.games)}</span>
                <span className="text-sm text-muted-foreground">{t("of MLS NEXT league games ended the way we said was most likely: win, draw or loss ({n} games)", { n: n(season.games) })}</span></p>
            )}
            <h3 className="heading-sm mb-4">{t("When we gave the favorite a chance,")} {t("how often it won")}</h3>
            <PairedBars series={[{ name: t("Predicted win"), c: "dim" }, { name: t("Actually won"), c: "blue" }]}
              rows={record.calibration.map((b) => ({ label: t("{p} favorite", { p: b.label }), a: b.expected, b: b.won, tip: t("{n} games with a winner", { n: n(b.n) }) }))} />
          </div>
          <div className="surface min-w-0 p-6">
            <h3 className="heading-sm">{t("Recent large events")}</h3>
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 font-normal">{t("Event")}</th><th className="px-3 py-2 text-right font-normal">{t("Favorite won")}</th><th className="py-2 text-right font-normal">{t("We expected")}</th>
              </tr></thead>
              <tbody>
                {graded.map((e) => (
                  <tr key={e.name} className="border-t border-border/50">
                    <td className="py-2.5"><Link prefetch={false} href={`/tournament/${encodeURIComponent(e.name)}?view=ratings`} className="font-medium hover:text-primary">{prettyEventName(e.name)}</Link></td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{pct(e.overall.favWon, e.overall.decided)}</td>
                    <td className="py-2.5 text-right text-muted-foreground tabular-nums">{pct(e.overall.expFavWon, e.overall.decided)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Link href="/events?view=past" className="mt-4 inline-block text-xs text-primary hover:underline">{t("All past results")}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
