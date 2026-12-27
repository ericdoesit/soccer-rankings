import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getUpcomingEvents, hasEventPage, formatDates, monthLabel } from "@/lib/events";
import { PastResults } from "./past-results";
import { segment, segmentItem } from "@/lib/ui-classes";
import { ChevronRight } from "lucide-react";
import { getPastEvents } from "@/lib/past-events";
import { SCOPE } from "@/lib/scope";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { tFor } from "@/lib/i18n";
import { prettyEventName } from "@/lib/event-name";
import { PENDING_SCHEDULES } from "@/lib/pending-schedules";

export async function generateMetadata({ params }: PageProps<"/[lang]/events">) {
  const { t } = await tFor(params);
  return { title: `${t("Events")} · Youth Soccer Rankings` };
}

const tab = segmentItem;

export default async function EventsPage({ params, searchParams }: PageProps<"/[lang]/events">) {
  const sp = (await searchParams) as { view?: string; q?: string; state?: string };
  const { t, lang } = await tFor(params);
  const past = sp.view === "past";
  const tabs = (
    <div className={segment}>
      <Link href="/events" className={tab(!past)}>{t("Upcoming")}</Link>
      <Link href="/events?view=past" className={tab(past)}>{t("Past results")}</Link>
    </div>
  );
  if (past) {
    return (
      <div className={PAGE_WRAP}>
        <PageHeader
          title={t("Events")}
          tail={t("past results.")}
          intro={<>{t("Tournaments that have finished, newest first: {n} events in California, or elsewhere with at least {k} of our California teams. Each one with enough rated games shows how the ratings, frozen before it began, called them. Leagues that run all season are not listed here.", { n: getPastEvents().length.toLocaleString(), k: SCOPE.minTeamsElsewhere })}</>}
        >
          {tabs}
        </PageHeader>
        <PastResults q={sp.q ?? ""} state={sp.state ?? ""} t={t} lang={lang} />
      </div>
    );
  }
  const { events: allUpcoming, until } = getUpcomingEvents();
  const today = new Date().toISOString().slice(0, 10);
  const events = allUpcoming.filter((e) => (e.end ?? e.start) >= today);
  const byMonth = new Map<string, typeof events>();
  for (const e of events) {
    const k = e.start.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), e]);
  }
  const withPredictions = events.filter(hasEventPage);

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title={t("Events")}
        tail={t("coming up.")}
        intro={<>{t("Major tournaments, State Cups and showcases over the next year, in California or elsewhere when California teams usually go")}{until ? ` (${t("through {d}", { d: formatDates(until, null, lang) })})` : ""}.</>}
        more={<p>{t("Listed: major competitions, events whose last edition had 300+ games, and events we have predictions for.")}</p>}
      >
        {tabs}
      </PageHeader>

      {withPredictions.length > 0 && (
        <Card className="mb-8">
          <CardContent>
            <p className="lowbrow mb-2">{t("Predictions")}</p>
            {withPredictions.map((e) => (
              <Link key={e.id} href={`/events/${e.id}`} className="flex flex-wrap items-baseline justify-between gap-2 py-1 hover:underline">
                <span className="font-semibold">{prettyEventName(e.name)}</span>
                <span className="text-sm text-muted-foreground">{formatDates(e.start, e.end, lang)} · {e.city ? `${e.city}, ` : ""}{e.state}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {events.length === 0 && <p className="text-muted-foreground">{t("No upcoming events yet.")}</p>}

      {[...byMonth.entries()].map(([month, list]) => (
        <section key={month} className="mb-8">
          <p className="lowbrow mb-3">{monthLabel(`${month}-01`, lang)}</p>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-[var(--surface-line)] px-6">
                {list.map((e) => {
                  const row = (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3.5">
                      <span className="w-40 shrink-0 text-sm tabular-nums text-muted-foreground">{formatDates(e.start, e.end, lang)}</span>
                      <span className="flex-1 min-w-[12rem] text-sm font-medium">{prettyEventName(e.name)}</span>
                      <span className="text-sm text-muted-foreground">{e.city ? `${e.city}, ` : ""}{e.state}</span>
                      {e.kind !== "Tournament" && <Badge variant="secondary">{t(e.kind)}</Badge>}
                      {e.datesTentative && <Badge variant="outline">{t("Tentative")}</Badge>}
                      {e.lastEditionGames ? <span className="text-xs text-muted-foreground">{t("last time {n} games", { n: e.lastEditionGames.toLocaleString() })}</span> : null}
                      {hasEventPage(e) && <Badge>{t("Predictions")}</Badge>}
                      {(hasEventPage(e) || PENDING_SCHEDULES[e.id]) && <span className="row-arrow ml-auto" aria-hidden><ChevronRight strokeWidth={2} /></span>}
                    </div>
                  );
                  return hasEventPage(e) || PENDING_SCHEDULES[e.id]
                    ? <Link key={e.id} href={`/events/${e.id}`} className="group block">{row}</Link>
                    : <div key={e.id}>{row}</div>;
                })}
              </div>
            </CardContent>
          </Card>
        </section>
      ))}
    </div>
  );
}
