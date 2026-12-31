import { StatCards } from "@/components/stat-cards";
import Link from "next/link";
import { Check, Cross } from "@/components/marks";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPrediction, getUpcomingEvents, formatDates, type PredTeam, type PredMatch, type PredGroup, type KnockoutRow, type EventScore, type UpcomingEvent } from "@/lib/events";
import { hasRating, scheduledGameChances, scheduledGamesForEvent, scheduledGroupPredictions, scheduledEventView, type ScheduledGame, type ScheduledAgeGroup, type ScheduledEventView } from "@/lib/scheduled-games";
import { TrackEventButton } from "@/components/track-event-button";
import { PairedBars } from "@/components/about/charts";
import { chip, segment, segmentItem } from "@/lib/ui-classes";
import { tFor, type T, type Locale } from "@/lib/i18n";
import { prettyEventName } from "@/lib/event-name";
import { isNationalEvent } from "@/lib/predict";
import { CLUB_FIRST_TEAMS } from "@/lib/event-clubs";
import { PlanClubView, PlanFavorites } from "./plan-views";
import { PENDING_SCHEDULES, type PendingSchedule } from "@/lib/pending-schedules";

type L = { t: T; lang: Locale };

export async function generateMetadata({ params }: PageProps<"/[lang]/events/[id]">) {
  const { id } = await params;
  const { t } = await tFor(params);
  const eventId = Number(id);
  const p = getPrediction(eventId);
  const ev = p ? null : getUpcomingEvents().events.find((e) => e.id === eventId);
  const name = p?.event.name ?? (ev && scheduledGamesForEvent(ev.name).length ? ev.name : null);
  if (!name && ev && PENDING_SCHEDULES[eventId]) return { title: `${prettyEventName(ev.name)} · Youth Soccer Rankings` };
  return { title: name ? `${t("{e} predictions", { e: name })} · Youth Soccer Rankings` : `${t("Event")} · Youth Soccer Rankings` };
}

/** why a national MLS NEXT event's chances are closer than the ratings alone would give */
function NationalNote({ t }: { t: T }) {
  return <p>{t("Teams here come from conferences that rarely play each other, so their ratings are harder to compare. We count 60% of the rating gap, which makes the chances and goal margins closer than in league games.")}</p>;
}

const pct = (x: number | undefined) => `${Math.round(100 * (x ?? 0))}%`;
const eventHost = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** "Colorado Rush" + "Colorado Rush East U15G DPL" → "Colorado Rush East U15G DPL" */
function displayName(t: PredTeam) {
  const first = t.club.split(/\s+/)[0].toLowerCase();
  return t.team.toLowerCase().startsWith(first) ? t.team : `${t.club} ${t.team}`;
}

/** inside one age group every team is that age: drop the trailing "U11" (kept when a team plays up from another age) */
function shortName(name: string, age?: string) {
  return age ? name.replace(new RegExp(`\\s+${age}$`), "") : name;
}

function TeamName({ t, l, age }: { t: PredTeam; l: L; age?: string }) {
  const name = shortName(displayName(t), age);
  const note = t.rating === null ? l.t("no data") : t.match === "club" ? l.t("rating from a related team") : null;
  return (
    <span className="min-w-0">
      {t.teamId && t.rating !== null ? (
        <Link href={`/team/${t.teamId}`} className="hover:underline" title={t.match === "club" ? l.t("Rating from {n}", { n: t.matchedName ?? "" }) : undefined}>{name}</Link>
      ) : (
        <span>{name}</span>
      )}
      {note && <span className="ml-1.5 text-[11px] text-muted-foreground">({note})</span>}
    </span>
  );
}

function OutcomeBar({ m }: { m: { win: number; draw: number; loss: number } }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className="bg-primary" style={{ width: pct(m.win) }} />
      <div className="bg-muted-foreground/40" style={{ width: pct(m.draw) }} />
      <div className="bg-foreground/70" style={{ width: pct(m.loss) }} />
    </div>
  );
}

/** one side of a game: colour key, full team name (wraps, never cut off), chance of winning */
function SideLine({ swatch, p, children }: { swatch: string; p: number; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 items-start gap-2">
        <span className={`mt-[5px] size-2 shrink-0 rounded-full ${swatch}`} aria-hidden />
        <span className="min-w-0 break-words leading-snug">{children}</span>
      </span>
      <span className="shrink-0 tabular-nums font-semibold">{pct(p)}</span>
    </div>
  );
}

function MatchRow({ m: raw, l, age }: { m: PredMatch; l: L; age?: string }) {
  const { t, lang } = l;
  // scheduled matches: home team on the left, as on the event schedule
  const m = raw.schedule && raw.schedule.home === raw.b.label
    ? { ...raw, a: raw.b, b: raw.a, win: raw.loss, loss: raw.win, margin: -raw.margin, result: raw.result && { a: raw.result.b, b: raw.result.a } } : raw;
  const fav = m.margin >= 0 ? m.a : m.b;
  const gap = Math.abs(m.margin);
  const r = m.result;
  const call = (["win", "draw", "loss"] as const).reduce((x, y) => (m[y] > m[x] ? y : x));
  const actual = r ? (r.a > r.b ? "win" : r.a === r.b ? "draw" : "loss") : null;
  if (r && m.hindsight) {
    return (
      <div className="flex items-center justify-between gap-3 py-3 text-sm">
        <span className={`min-w-0 flex-1 ${r.a > r.b ? "font-semibold" : ""}`}><TeamName t={m.a} l={l} age={age} /></span>
        <span className="shrink-0 font-semibold tabular-nums">{r.a}–{r.b}</span>
        <span className={`min-w-0 flex-1 text-right ${r.b > r.a ? "font-semibold" : ""}`}><TeamName t={m.b} l={l} age={age} /></span>
      </div>
    );
  }
  const side = (x: PredTeam) => (m.schedule ? <TeamName t={x} l={l} age={age} /> : x.club);
  return (
    <div className="py-3">
      {m.schedule && (
        <p className="text-[11px] text-muted-foreground mb-1.5">
          #{m.schedule.match}{m.schedule.round ? ` · ${m.schedule.round}` : ""} · {formatDates(m.schedule.date, null, lang)} {m.schedule.time} · {m.schedule.field.replace("Arizona Athletic Grounds - ", "")}
        </p>
      )}
      <div className="space-y-1 text-sm">
        <SideLine swatch="bg-primary" p={m.win}>{side(m.a)}</SideLine>
        <SideLine swatch="bg-foreground/70" p={m.loss}>{side(m.b)}</SideLine>
      </div>
      <div className="mt-2"><OutcomeBar m={m} /></div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {gap < 0.25 ? t("Even match") : t(gap >= 1.05 ? "{c} by {g} goals" : "{c} by {g} goal", { c: shortName(fav.club, age), g: gap.toFixed(1) })}
        {" · "}{t("Draw {p}", { p: pct(m.draw) })}
        {r && (
          <>
            {" · "}
            <span className="font-semibold text-foreground tabular-nums">{t("Final")} {r.a}–{r.b}</span>
            {" · "}
            <span className={actual === call ? "text-foreground" : undefined}>{actual === call ? <span className="inline-flex items-baseline gap-1"><Check /><span>{t("called it")}</span></span> : <span className="inline-flex items-baseline gap-1"><Cross /><span>{t("missed")}</span></span>}</span>
          </>
        )}
      </p>
    </div>
  );
}

// ---- scheduled events (collected event schedules, no predictions file): the games and our chances ----

function ScheduledTeam({ name, teamId, l }: { name: string; teamId: number | null; l: L }) {
  const rated = hasRating(teamId);
  return (
    <>
      {rated ? <Link href={`/team/${teamId}`} className="hover:underline">{name}</Link> : name}
      {!rated && <span className="ml-1.5 text-[11px] text-muted-foreground">({l.t("no data")})</span>}
    </>
  );
}

function ScheduledMatchRow({ g, l }: { g: ScheduledGame; l: L }) {
  const { t, lang } = l;
  const c = scheduledGameChances(g);
  const gap = Math.abs(c.margin);
  const fav = c.margin >= 0 ? g.home : g.away;
  return (
    <div className="py-3">
      <p className="text-[11px] text-muted-foreground mb-1.5">
        #{g.id} · {formatDates(g.date, null, lang)} {g.time}{g.location ? ` · ${g.location}` : ""}
      </p>
      <div className="space-y-1 text-sm">
        <SideLine swatch="bg-primary" p={c.win}><ScheduledTeam name={g.home} teamId={g.homeTeamId} l={l} /></SideLine>
        <SideLine swatch="bg-foreground/70" p={c.loss}><ScheduledTeam name={g.away} teamId={g.awayTeamId} l={l} /></SideLine>
      </div>
      <div className="mt-2"><OutcomeBar m={c} /></div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {gap < 0.25 ? t("Even match") : t(gap >= 1.05 ? "{c} by {g} goals" : "{c} by {g} goal", { c: fav, g: gap.toFixed(1) })}
        {" · "}{t("Draw {p}", { p: pct(c.draw) })}
      </p>
    </div>
  );
}

const PAGE_SIZE = 300;

/** an event whose schedule isn't out yet: its key dates and last year's results */
function PendingEvent({ ev, s, l }: { ev: UpcomingEvent; s: PendingSchedule; l: L }) {
  const { t, lang } = l;
  const place = ev.city ? `${ev.city}, ${ev.state}` : ev.state;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">&larr; {t("Upcoming events")}</Link>
      <h1 className="display mt-2 mb-2">{prettyEventName(ev.name)}</h1>
      <p className="lowbrow mb-4">{formatDates(ev.start, ev.end, lang)} · {place}</p>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {ev.kind !== "Tournament" && <Badge variant="secondary">{t(ev.kind)}</Badge>}
        <TrackEventButton event={{ id: ev.id, name: prettyEventName(ev.name), start: ev.start, end: ev.end, place }} />
        {ev.url && (
          <a href={ev.url} target="_blank" rel="noopener noreferrer" className={chip(false)}>
            {eventHost(ev.url) || t("Event website")} &#8599;
          </a>
        )}
      </div>
      <Card>
        <CardHeader><CardTitle className="heading-sm">{t("The schedule isn't out yet")}</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <p className="max-w-3xl text-muted-foreground">
            {t("The organizer expects to publish it around {d}. Once we load it, this page will show the clubs, divisions, games and predictions.", { d: formatDates(s.scheduleDue, s.scheduleDue, lang) })}
          </p>
          <dl className="mt-4 max-w-md divide-y divide-[var(--surface-line)]">
            {s.dates.map(([label, d]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt>{t(label)}</dt>
                <dd className="tabular-nums text-muted-foreground">{formatDates(d, d, lang)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">{t("The organizer marks these dates as tentative.")}</p>
          {s.lastEdition && (
            <p className="mt-4"><Link href={`/tournament/${encodeURIComponent(s.lastEdition)}`} className="text-primary hover:underline">{t("See last year's results")}</Link></p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ScheduledEvent({ ev, v, sp, l }: { ev: UpcomingEvent; v: ScheduledEventView; sp: { view?: string; club?: string; gender?: string; age?: string; bracket?: string; page?: string }; l: L }) {
  const { t, lang } = l;
  const base = `/events/${ev.id}`;
  const tab = segmentItem;
  // same tabs and order as a finished event's page; a large event opens on the club list
  const view = sp.view === "games" || sp.view === "predictions" || sp.view === "divisions" || sp.view === "clubs" ? sp.view
    : sp.club ? "clubs" : sp.age || sp.gender || v.teams < CLUB_FIRST_TEAMS ? "divisions" : "clubs";
  const allGames = view === "games";
  const tabs = (
    <div className="mb-8 max-w-full overflow-x-auto [scrollbar-width:none]">
      <div className={`${segment} whitespace-nowrap`}>
        <Link href={`${base}?view=clubs`} className={tab(view === "clubs")}>{t("By club")}</Link>
        <Link href={`${base}?view=divisions`} className={tab(view === "divisions")}>{t("By division")}</Link>
        <Link href={`${base}?view=games`} className={tab(allGames)}>{t("All games")}</Link>
        <Link href={`${base}?view=predictions`} className={tab(view === "predictions")}>{t("Predictions")}</Link>
      </div>
    </div>
  );
  const heading = (
    <>
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">&larr; {t("Upcoming events")}</Link>
      <h1 className="display mt-2 mb-2">{prettyEventName(ev.name)}</h1>
      <p className="lowbrow mb-4">
        {formatDates(ev.start, ev.end, lang)}{ev.city ? ` · ${ev.city}, ${ev.state}` : ` · ${ev.state}`} · {t("{n} games", { n: v.games.length.toLocaleString() })} · {t("{n} teams", { n: v.teams.toLocaleString() })} · {t("{n} divisions", { n: v.divisions })}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ev.kind !== "Tournament" && <Badge variant="secondary">{t(ev.kind)}</Badge>}
        <TrackEventButton event={{ id: ev.id, name: prettyEventName(ev.name), start: ev.start, end: ev.end, place: ev.city ? `${ev.city}, ${ev.state}` : ev.state }} />
        {ev.url && (
          <a href={ev.url} target="_blank" rel="noopener noreferrer" className={chip(false)}>
            {eventHost(ev.url) || t("Event website")} &#8599;
          </a>
        )}
      </div>
    </>
  );

  if (allGames) {
    const pageCount = Math.ceil(v.games.length / PAGE_SIZE);
    const requested = Number(sp.page);
    const page = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), pageCount) : 1;
    const pageGames = v.games.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const byDate = new Map<string, ScheduledGame[]>();
    for (const g of pageGames) byDate.set(g.date, [...(byDate.get(g.date) ?? []), g]);
    const pageHref = (p: number) => `${base}?view=games&page=${p}`;
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        {heading}
        {tabs}
        <div className="flex gap-4 mb-8">
          <span className="lowbrow">{t("{n} games", { n: v.games.length.toLocaleString() })}</span>
          {pageCount > 1 && <span className="lowbrow">{t("page {a} of {b}", { a: page, b: pageCount })}</span>}
        </div>
        {[...byDate.entries()].map(([date, list]) => (
          <div key={date} className="mb-6">
            <p className="lowbrow mb-3">{formatDates(date, null, lang)}</p>
            <Card>
              <CardContent className="grid gap-x-8 md:grid-cols-2">
                {list.map((g) => <ScheduledMatchRow key={g.id} g={g} l={l} />)}
              </CardContent>
            </Card>
          </div>
        ))}
        {pageCount > 1 && (
          <nav className="flex items-center justify-between mt-8" aria-label={t("Pages")}>
            {page > 1 ? <Link href={pageHref(page - 1)} className="text-sm text-primary hover:underline">&larr; {t("Newer games")}</Link> : <span />}
            <span className="lowbrow">{t("page {a} of {b}", { a: page, b: pageCount })}</span>
            {page < pageCount ? <Link href={pageHref(page + 1)} className="text-sm text-primary hover:underline">{t("Older games")} &rarr;</Link> : <span />}
          </nav>
        )}
      </div>
    );
  }

  if (view === "clubs") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        {heading}
        {tabs}
        <PlanClubView v={v} base={base} club={sp.club ?? null} age={sp.age ?? null} l={l} />
      </div>
    );
  }

  const pill = chip;
  const genders = (["Boys", "Girls"] as const).filter((g) => v.groups.some((x) => x.gender === g));
  const gender = genders.find((g) => g === sp.gender) ?? genders[0];
  const agesFor = (g: string) => v.groups.filter((x) => x.gender === g).map((x) => x.ageGroup);
  const ageGroups = v.groups.filter((x) => x.gender === gender);
  const ratedCount = (g: ScheduledAgeGroup) => g.divisions.reduce((n, d) => n + d.rated, 0);
  // no age picked: open the age group with the most predicted games (the youngest groups have almost no ratings yet)
  const group = ageGroups.find((x) => x.ageGroup === sp.age) ?? [...ageGroups].sort((a, b) => ratedCount(b) - ratedCount(a))[0];
  const brackets = group.divisions; // flight order: Super Cup → Classic Cup
  const bracket = brackets.find((d) => d.level === sp.bracket) ?? brackets[0]; // the top flight unless one is picked
  const groups = scheduledGroupPredictions(bracket);
  const href = (g: string, a?: string, b?: string) => {
    const q = new URLSearchParams();
    q.set("view", view);
    q.set("gender", g);
    if (a) q.set("age", a);
    if (b) q.set("bracket", b);
    return `${base}?${q}`;
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {heading}
      {tabs}
      <div className="mb-2 flex flex-wrap gap-2">
        {genders.map((g) => (
          <Link key={g} href={href(g, agesFor(g).includes(group.ageGroup) ? group.ageGroup : undefined)} scroll={false} className={pill(g === gender)}>{t(g)}</Link>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        {ageGroups.map((a) => (
          <Link key={a.key} href={href(gender, a.ageGroup)} scroll={false} className={pill(a.key === group.key)}>{a.ageGroup}</Link>
        ))}
      </div>
      {view === "predictions" && (
        <div className="mt-6">
          <PlanFavorites group={group} base={base} l={l} note={isNationalEvent(v.games[0]?.event ?? "", v.games[0]?.date) && <div className="mb-6 text-sm text-muted-foreground"><NationalNote t={t} /></div>} />
          <div className="mt-6"><Card>
        <CardContent className="text-sm text-muted-foreground space-y-1.5">
          <p>
            <span className="font-semibold text-foreground">{t("How these predictions work.")}</span>{" "}
            {t("Each match is predicted from the two teams' ratings: the chances come from how past games between teams with a similar rating gap ended. Each group is then played out 10,000 times to get every team's chance of finishing first.")}
          </p>
          <p>
            {t("In each game the bar shows the chance the top team wins, a draw, and the bottom team wins.")}{" "}
            {t("{a} of {b} teams have a rating. Teams marked “no data” are treated as an average team in their age group.", { a: v.ratedTeams.toLocaleString(), b: v.teams.toLocaleString() })}
          </p>
          {isNationalEvent(v.games[0]?.event ?? "", v.games[0]?.date) && <NationalNote t={t} />}
        </CardContent>
      </Card></div>
        </div>
      )}
      {view === "divisions" && <>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">{t("Bracket:")}</span>
        {brackets.map((d) => (
          <Link key={d.label} href={href(gender, group.ageGroup, d.level)} scroll={false} className={pill(d.label === bracket.label)}>{d.level || d.label}</Link>
        ))}
      </div>

      <section key={bracket.label} className="mb-8">
        <h2 className="heading mb-1">{bracket.label}</h2>
        <p className="lowbrow mb-4">
          {t("{n} teams", { n: bracket.teams.length })} · {t("{n} groups", { n: groups.length })} · {t("{n} games", { n: bracket.games.length })}
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => <GroupCard key={g.name} g={g} l={l} age={group.ageGroup} />)}
        </div>
      </section>

      </>}

      <p className="mt-10 text-xs text-muted-foreground">
        {t("Chances use our current ratings. Games are as scheduled; fields and times can change.")}
      </p>
    </div>
  );
}

const pct1 = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "—");

/** After the event: the pre-event predictions graded against the results. */
function ModelResults({ s, generatedAt, teams, l }: { s: EventScore; generatedAt: string; teams: Map<string, PredTeam>; l: L }) {
  const { t, lang } = l;
  const big = s.bigUpsets;
  const nm = (label: string | null | undefined) => (label ? (teams.has(label) ? displayName(teams.get(label)!) : label) : "");
  return (
    <section className="mt-6 space-y-6">
      <div>
        <h2 className="heading-sm">{t("How the ratings did")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("These predictions were made on {d}, before the event, and haven't been changed. Here they are checked against {n} results.", { d: formatDates(generatedAt.slice(0, 10), null, lang), n: s.games })}
        </p>
      </div>
      <StatCards stats={[
        { value: pct1(s.correct, s.games), label: t("called right"),
          detail: t("{a} of {b} games ended in the result we rated most likely (win, draw or loss). A random pick gets about a third.", { a: s.correct, b: s.games }) },
        !!s.favGames && { value: pct1(s.favWon ?? 0, s.favGames), label: t("higher-rated team won"),
          detail: t("Games with a winner that went to our favorite. {n} more were draws.", { n: s.draws ?? 0 }) },
        !!s.rated && !!s.noData && s.noData.games > 0 && { value: <>{pct1(s.rated.correct, s.rated.games)} <span className="text-xl tracking-normal text-muted-foreground">{t("vs")} {pct1(s.noData.correct, s.noData.games)}</span></>, label: t("with and without data"),
          detail: t("Called right when both teams had a rating, compared with games that had a “no data” team ({a} of {b} games).", { a: s.noData.games, b: s.games }) },
        !!big && big.games > 0 && { value: <>{big.lost} <span className="text-xl tracking-normal text-muted-foreground">{t("of {n}", { n: big.games })}</span></>, label: t("big upsets"),
          detail: <>{t("Strong favorites (70%+) that lost")}{big.lostNoData ? t(", {n} of them in games with a team we had no data on", { n: big.lostNoData }) : ""}</> },
      ]} />
      <Card>
        <CardContent className="space-y-6">
        {s.buckets && s.buckets.length > 1 && (
          <div>
            <p className="chart-title">{t("Predicted vs actual favorite win rate")}</p>
            <PairedBars
              series={[{ name: t("Predicted win"), c: "dim" }, { name: t("Actually won"), c: "blue" }]}
              rows={s.buckets.map((b) => ({
                label: b.from === 0 ? t("Under 50% favorite") : t("{p} favorite", { p: `${Math.round(b.from * 100)}–${Math.round(b.to * 100)}%` }),
                a: b.predicted, b: b.won / b.games,
                tip: `${t("{n} games", { n: b.games })} · ${t("{p}% drawn", { p: Math.round((100 * b.drew) / b.games) })}`,
              }))}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {t("Games grouped by how likely we made the favorite to win. Draws count as not winning.")}
            </p>
          </div>
        )}

        {s.finals && s.finals.length > 0 && (
          <div>
            <p className="chart-title">{t("SuperGroup champions")}</p>
            <div className="divide-y divide-border/50 text-sm">
              {s.finals.map((f) => {
                const favWon = f.winner === f.favorite;
                return (
                  <div key={`${f.division}${f.group}`} className="grid gap-1 py-2.5 md:grid-cols-[4rem_1fr_1.4fr] md:gap-4">
                    <span className="font-semibold">{f.division}{f.kind === "group" ? ` ${f.group.replace("SuperGroup ", "")}` : ""}</span>
                    <span className="text-muted-foreground">{t("Favorite:")} <span className="text-foreground">{nm(f.favorite)}</span>{" "}({pct(f.favChance)})</span>
                    <span>
                      {f.kind === "final" ? <>{t("Final")}: {nm(f.home)} <span className="font-semibold tabular-nums">{f.score}</span> {nm(f.away)}</> : <>{t("Won by")} {nm(f.winner)}</>}
                      <span className="text-muted-foreground">
                        {f.winner === null
                          ? ` · ${t(f.home === f.favorite || f.away === f.favorite ? "favorite reached the final, decided on penalties" : "decided on penalties")}`
                          : favWon ? <> · <span className="inline-flex items-baseline gap-1"><Check /><span>{t("the favorite")}</span></span></> : f.winnerRank ? ` · ${t("our #{n} pick ({p})", { n: f.winnerRank, p: pct(f.winnerChance ?? 0) })}` : ""}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            {s.groups && s.groups.played > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("Across all {n} round-robin groups, our favorite finished first in {a}; the model expected about {e}.", { n: s.groups.played, a: s.groups.favTopped, e: Math.round(s.groups.expected) })}
              </p>
            )}
          </div>
        )}

        {s.upsets && s.upsets.length > 0 && (
          <div>
            <p className="chart-title">{t("Biggest upsets")}</p>
            <div className="divide-y divide-border/50 text-sm">
              {s.upsets.slice(0, 5).map((u) => (
                <div key={`${u.division}${u.fav}${u.opp}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                  <span><span className="font-semibold tabular-nums">{pct(u.chance)}</span>{" "}{t("favorite")} {nm(u.fav)} {t("lost")} <span className="tabular-nums">{u.score}</span>{" "}{t("to")} {nm(u.opp)}</span>
                  <span className="text-xs text-muted-foreground">{u.division} {u.group}{u.noData ? ` · ${t("no-data team")}` : ""}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-border/50 pt-5 text-sm">
          <p>
            <span className="font-semibold">{t("What this tells us.")}</span>{" "}
            {s.noData && s.noData.games > 0 ? (
              <>
                {t("In games where both teams had a rating, the favorite won")}{" "}
                {s.rated?.favGames ? `${pct(s.rated.favWon / s.rated.favGames)} (${t("{a} of {b}", { a: s.rated.favWon, b: s.rated.favGames })})` : t("most decided matches")}.{" "}
                {t("{a} of {b} games ({p}) involved a team marked “no data” (often playing under a different name than in their league), where predictions are much less certain.", { a: s.noData.games, b: s.games, p: pct(s.noData.games / s.games) })}
              </>
            ) : (
              <>
                {t("Every team in this event had a prior rating; the favorite won")}{" "}
                {s.favGames ? t("{a} of {b} decided games ({p})", { a: s.favWon ?? 0, b: s.favGames, p: pct((s.favWon ?? 0) / s.favGames) }) : t("{a} of {b} games", { a: s.correct, b: s.games })}.
              </>
            )}
          </p>
        </div>
        </CardContent>
      </Card>
    </section>
  );
}

function GroupCard({ g, l, age }: { g: PredGroup; l: L; age?: string }) {
  const { t } = l;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="heading-sm">{g.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-3">
          <div className="flex justify-between lowbrow mb-1"><span>{t("Team")}</span><span>{t("Wins group · exp. pts")}</span></div>
          {g.teams.map((tm) => (
            <div key={tm.label} className="flex items-center justify-between gap-3 py-1 text-sm">
              <TeamName t={tm} l={l} age={age} />
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{pct(tm.winGroup)}</span>
                <span className="text-muted-foreground"> · {(tm.expPoints ?? 0).toFixed(1)}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="divide-y divide-border/50 border-t border-border/50">
          {g.matches.map((m) => <MatchRow key={`${m.a.label}|${m.b.label}`} m={m} l={l} age={age} />)}
        </div>
      </CardContent>
    </Card>
  );
}

function KnockoutList({ rows, l }: { rows: KnockoutRow[]; l: L }) {
  const { t, lang } = l;
  return (
    <div className="divide-y divide-border/50">
      {rows.map((k) => (
        <div key={k.match} className="py-2 text-sm">
          <p className="text-[11px] text-muted-foreground">
            #{k.match} · {k.round} · {formatDates(k.date, null, lang)} {k.time} · {k.field.replace("Arizona Athletic Grounds - ", "")}
          </p>
          <p>{k.home} {t("vs")} {k.away}</p>
          {k.likely && (
            <p className="text-[11px] text-muted-foreground">
              {t("Most likely:")} {k.likely.home} {t("vs")} {k.likely.away} ({pct(k.likely.chance)})
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function BracketCard({ g, l }: { g: PredGroup; l: L }) {
  const { t } = l;
  const sim = g.teams.some((t) => t.reach);
  // an 8-team bracket starts at the quarterfinals, so nobody "reaches" them: the column would be all 0%
  const showQf = g.teams.some((t) => t.reach && t.reach.qf > 0);
  const main = (g.knockout ?? []).filter((k) => !/consolation/i.test(k.round));
  const consolation = (g.knockout ?? []).filter((k) => /consolation/i.test(k.round));
  return (
    <Card className="mb-6">
      <CardHeader className="pb-2">
        <CardTitle className="heading-sm">{g.name}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {sim
            ? t("Single-elimination bracket, played out 10,000 times. A draw goes to penalties (counted as 50/50).")
            : t("Championship bracket: teams ranked by rating until the bracket is posted.")}
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {sim && (
          <div className="flex items-center gap-3 px-4 pb-1 lowbrow">
            <span className="flex-1">{t("Team")}</span>
            <span className="w-14 text-right">{t("Rating")}</span>
            {showQf && <span className="w-14 text-right">{t("Quarters")}</span>}
            <span className="w-14 text-right">{t("Semis")}</span>
            <span className="w-14 text-right">{t("Final")}</span>
            <span className="w-14 text-right">{t("Title")}</span>
          </div>
        )}
        <div className="divide-y divide-border/50">
          {g.teams.map((tm, i) => (
            <div key={tm.label} className="flex items-center gap-3 px-4 py-2 text-sm">
              {!sim && <span className="w-6 text-right tabular-nums text-muted-foreground">{i + 1}</span>}
              <span className="flex-1 min-w-0"><TeamName t={tm} l={l} /></span>
              {!sim && <span className="w-16 text-right tabular-nums text-muted-foreground">{tm.record ?? ""}</span>}
              <span className={`${sim ? "w-14" : "w-12"} text-right tabular-nums ${sim ? "text-muted-foreground" : "font-semibold"}`}>{tm.rating !== null ? tm.rating.toFixed(2) : "—"}</span>
              {tm.reach && (
                <>
                  {showQf && <span className="w-14 text-right tabular-nums text-muted-foreground">{pct(tm.reach.qf)}</span>}
                  <span className="w-14 text-right tabular-nums text-muted-foreground">{pct(tm.reach.sf)}</span>
                  <span className="w-14 text-right tabular-nums">{pct(tm.reach.final)}</span>
                  <span className="w-14 text-right tabular-nums font-semibold">{pct(tm.reach.title)}</span>
                </>
              )}
            </div>
          ))}
        </div>
        {g.matches.length > 0 && (
          <div className="border-t border-border/50 px-4 pt-3">
            <p className="lowbrow">{t("First round")}</p>
            <div className="grid gap-x-8 md:grid-cols-2">
              {g.matches.map((m) => <MatchRow key={`${m.a.label}|${m.b.label}`} m={m} l={l} />)}
            </div>
          </div>
        )}
        {main.length > 0 && (
          <div className="border-t border-border/50 px-4 pt-3 pb-2">
            <p className="lowbrow">{t("Later rounds")}</p>
            <KnockoutList rows={main} l={l} />
          </div>
        )}
        {consolation.length > 0 && (
          <details className="border-t border-border/50 px-4 py-3">
            <summary className="cursor-pointer lowbrow">{t("Consolation rounds ({n} matches)", { n: consolation.length })}</summary>
            <KnockoutList rows={consolation} l={l} />
          </details>
        )}
      </CardContent>
    </Card>
  );
}

export default async function EventPage({ params, searchParams }: PageProps<"/[lang]/events/[id]">) {
  const { id } = await params;
  const l = await tFor(params);
  const { t, lang } = l;
  const eventId = Number(id);
  const p = getPrediction(eventId);
  if (!p) {
    // no predictions file yet: an event with a collected schedule gets a tournament-style page
    const ev = getUpcomingEvents().events.find((x) => x.id === eventId);
    const v = ev ? scheduledEventView(ev.name) : null;
    if (ev && !v?.games.length && PENDING_SCHEDULES[eventId]) return <PendingEvent ev={ev} s={PENDING_SCHEDULES[eventId]} l={l} />;
    if (!ev || !v || v.games.length === 0) notFound();
    const sp = (await searchParams) as { view?: string; club?: string; gender?: string; age?: string; bracket?: string; page?: string };
    return <ScheduledEvent ev={ev} v={v} sp={sp} l={l} />;
  }
  const e = p.event;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">&larr; {t("Upcoming events")}</Link>
      <h1 className="display mt-2">{prettyEventName(e.name)}</h1>
      <p className="mt-1 text-muted-foreground">
        {formatDates(e.start, e.end, lang)}{e.venue ? ` · ${e.venue}` : ""}{e.city ? ` · ${e.city}, ${e.state}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TrackEventButton event={{ id: eventId, name: prettyEventName(e.name), start: e.start ?? "", end: e.end ?? null, place: e.city ? `${e.city}, ${e.state}` : (e.state ?? "") }} />
        {e.league && <Badge variant="secondary">{e.league}</Badge>}
        {e.gender && <Badge variant="outline">{t(e.gender)}</Badge>}
      </div>
      {e.format && <p className="mt-4 max-w-3xl text-sm">{e.format}</p>}

      {p.score?.buckets && (
        <ModelResults s={p.score} generatedAt={p.generatedAt}
          teams={new Map(p.divisions.flatMap((d) => d.groups.flatMap((g) => g.teams)).map((tm) => [tm.label, tm]))} l={l} />
      )}

      <Card className="mt-6">
        <CardContent className="text-sm text-muted-foreground space-y-1.5">
          <p>
            <span className="font-semibold text-foreground">{t("How these predictions work.")}</span>{" "}{t("Each match is predicted from the two teams' ratings: the chances come from how past games between teams with a similar rating gap ended. Each group is then played out 10,000 times to get every team's chance of finishing first.")}
          </p>
          <p>
            {t("In each game the bar shows the chance the top team wins, a draw, and the bottom team wins.")}{" "}
            {t("{a} of {b} teams have a rating. Teams marked “no data” are treated as an average team in their age group.", { a: p.teams.rated, b: p.teams.total })}
          </p>
          {isNationalEvent(e.name, e.start) && <NationalNote t={t} />}
          {p.score && !p.score.buckets && (
            <p className="text-foreground">
              {t("Result check: the most likely result was right in {a} of {b} games.", { a: p.score.correct, b: p.score.games })}
            </p>
          )}
        </CardContent>
      </Card>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label={t("Age groups")}>
        {p.divisions.map((d) => (
          <a key={d.division} href={`#${d.division}`} className={chip(false)}>{d.division}</a>
        ))}
      </nav>

      {p.divisions.map((d) => {
        const brackets = d.groups.filter((g) => g.kind === "bracket");
        const superRR = d.groups.filter((g) => g.kind === "round-robin" && /supergroup/i.test(g.name));
        const showcase = d.groups.filter((g) => g.kind === "round-robin" && !/supergroup/i.test(g.name));
        return (
          <section key={d.division} id={d.division} className="mt-10 scroll-mt-20">
            <h2 className="heading mb-1">{d.division} {e.gender ? t(e.gender) : ""}</h2>
            <p className="lowbrow mb-4">{t("{n} teams", { n: d.teams })}</p>
            {superRR.length > 0 || brackets.some((g) => /supergroup/i.test(g.name)) ? <h3 className="heading-sm mb-3">SuperGroup</h3> : null}
            {brackets.map((g) => <BracketCard key={g.name} g={g} l={l} />)}
            {superRR.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2 mb-6">{superRR.map((g) => <GroupCard key={g.name} g={g} l={l} />)}</div>
            )}
            {showcase.length > 0 && <h3 className="heading-sm mb-3">{t("Showcase groups")}</h3>}
            <div className="grid gap-4 md:grid-cols-2">
              {showcase.map((g) => <GroupCard key={g.name} g={g} l={l} />)}
            </div>
          </section>
        );
      })}

      <p className="mt-10 text-xs text-muted-foreground">
        {t("Ratings as of {a} · predictions generated {b}.", { a: p.ratingsFrom.slice(0, 10), b: p.generatedAt.slice(0, 10) })}
      </p>
    </div>
  );
}
