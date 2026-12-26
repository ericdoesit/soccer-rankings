import { clockTime } from "@/lib/clock-time";
import Link from "next/link";
import { getEventData } from "@/lib/event-data";
import { formatDates, type PredGroup, type PredTeam } from "@/lib/events";
import { chip } from "@/lib/ui-classes";
import { ClubFinder, type FinderClub } from "@/components/tournament/club-finder";
import { getScheduledClubs, planFor, type PlanClub, type PlanTeam } from "@/lib/scheduled-clubs";
import { groupCall, scheduledGroupPredictions, type ScheduledAgeGroup, type ScheduledEventView } from "@/lib/scheduled-games";
import type { T, Locale } from "@/lib/i18n";

/** "By club" and "Predictions" for an event that has a schedule: the same layout as a finished event's page */
type L = { t: T; lang: Locale };
const pct = (x: number | undefined) => `${Math.round(100 * (x ?? 0))}%`;
const divisionHref = (base: string, x: { gender: string; ageGroup: string; bracket: string }) =>
  `${base}?${new URLSearchParams({ view: "divisions", gender: x.gender, age: x.ageGroup, bracket: x.bracket })}`;
const shortDay = (d: string, lang: Locale) => formatDates(d, null, lang).replace(/,? \d{4}$/, "");
const nameOf = (t: PredTeam) => (t.teamId !== null ? getEventData().team(t.teamId)?.name ?? t.team : t.team);

const ageSpan = (teams: PlanTeam[]) => {
  const n = [...new Set(teams.map((t) => t.ageGroup))].sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
  return n.length > 1 ? `${n[0]}–${n[n.length - 1]}` : n[0] ?? "";
};

function PlanCard({ team, base, l }: { team: PlanTeam; base: string; l: L }) {
  const { t, lang } = l;
  const { group, me, games } = planFor(team);
  const single = group?.matches.length === 1;
  const call = group ? groupCall(group) : null;
  return (
    <article className="surface flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-sm bg-foreground px-1.5 py-0.5 text-xs font-medium text-background">{t(team.gender)} {team.ageGroup}</span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{team.level}</span>
      </div>
      <h3 className="mt-3 text-sm font-medium">
        {team.id !== null && me?.rating != null ? <Link href={`/team/${team.id}`} className="hover:text-primary">{team.name}</Link> : team.name}
        {team.stateRank && <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">{team.stateRank}</span>}
      </h3>
      {me && call && call.kind !== "unknown" && call.kind !== "won" && me.rating !== null && (
        <p className="mt-3 flex items-baseline gap-2"><span className="text-2xl font-semibold tabular-nums">{pct(me.winGroup)}</span>
          <span className="text-xs text-muted-foreground">{t(single ? "chance to go through" : "chance to win its group")}</span></p>
      )}
      <ul className="mt-3 divide-y divide-border/50 border-t border-border/50">
        {games.map((g) => (
          <li key={g.id} className="py-2 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">{g.opponent?.teamId != null && g.opponent.rating !== null
                ? <Link prefetch={false} href={`/team/${g.opponent.teamId}`} className="hover:text-primary">{nameOf(g.opponent)}</Link> : g.opponentName}</span>
              {g.score
                ? <span className={`shrink-0 tabular-nums ${g.score.us > g.score.them ? "font-semibold" : "text-muted-foreground"}`}>{t(g.score.us > g.score.them ? "Won" : g.score.us < g.score.them ? "Lost" : "Tied")} {g.score.us}–{g.score.them}</span>
                : g.opponent && g.opponent.rating !== null && me?.rating != null
                  ? <span className="shrink-0 tabular-nums" title={t("{w} win · {d} draw · {l} loss", { w: pct(g.win), d: pct(g.draw), l: pct(g.loss) })}><span className="font-semibold">{pct(g.win)}</span> <span className="text-xs text-muted-foreground">{t("to win")}</span></span>
                  : <span className="shrink-0 text-xs text-muted-foreground">{t("no data")}</span>}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">{shortDay(g.date, lang)}{g.time ? ` · ${clockTime(g.time)}` : ""}{g.field ? ` · ${g.field}` : ""}</p>
          </li>
        ))}
      </ul>
      <Link prefetch={false} href={divisionHref(base, team)} className="mt-auto border-t border-border/50 pt-3 text-xs text-primary hover:underline">{t("See the whole division")}</Link>
    </article>
  );
}

export function PlanClubView({ v, base, club, age, l }: { v: ScheduledEventView; base: string; club: string | null; age: string | null; l: L }) {
  const { t } = l;
  const { clubs, unmatched } = getScheduledClubs(v);
  const picked = club ? [...clubs, ...unmatched].find((c) => c.key === club) : undefined;
  if (!picked) {
    const row = (c: PlanClub): FinderClub => ({ key: c.key, name: c.name, state: c.state, teams: c.teams.length, ages: ageSpan(c.teams) });
    return <ClubFinder base={base} sections={[
      { title: "California clubs", clubs: clubs.filter((c) => c.california).map(row) },
      { title: "Clubs from elsewhere", clubs: clubs.filter((c) => !c.california).map(row) },
      { title: "Teams entered without a club name", clubs: unmatched.map(row) },
    ].filter((s) => s.clubs.length)} />;
  }
  const key = (x: PlanTeam) => `${x.gender}|${x.ageGroup}`;
  const ages = [...new Map(picked.teams.map((x) => [key(x), x])).entries()];
  const on = ages.some(([k]) => k === age) ? age : null;
  const teams = on ? picked.teams.filter((x) => key(x) === on) : picked.teams;
  const href = `${base}?club=${encodeURIComponent(picked.key)}`;
  return (
    <div>
      <Link href={`${base}?view=clubs`} className="text-sm text-primary hover:underline">&larr; {t("All clubs at this event")}</Link>
      <h2 className="heading mt-4">{picked.name}</h2>
      <p className="lowbrow mt-2 mb-5">{picked.state && <>{picked.state} · </>}{picked.teams.length === 1 ? t("1 team") : t("{n} teams", { n: picked.teams.length })}
        {picked.slug && <> · <Link href={`/club/${picked.slug}`} className="text-primary hover:underline">{t("Club page")}</Link></>}</p>
      {ages.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link href={href} scroll={false} className={chip(!on)}>{t("All ages")}</Link>
          {ages.map(([k, x]) => <Link key={k} href={`${href}&age=${encodeURIComponent(k)}`} scroll={false} className={chip(on === k)}>{x.gender === "Girls" ? "G" : "B"}{x.ageGroup}</Link>)}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{teams.map((x) => <PlanCard key={x.key} team={x} base={base} l={l} />)}</div>
      <p className="mt-6 text-xs text-muted-foreground">{t("Chances use our current ratings and will change as games are played. Check times and fields with the event before you travel.")}</p>
    </div>
  );
}

function Call({ g, l }: { g: PredGroup; l: L }) {
  const { t } = l;
  const call = groupCall(g);
  const single = g.matches.length === 1;
  const link = (x: PredTeam) => (x.teamId !== null && x.rating !== null ? <Link prefetch={false} href={`/team/${x.teamId}`} className="hover:text-primary">{nameOf(x)}</Link> : nameOf(x));
  const others = (skip: number) => g.teams.slice(skip).map(nameOf).join(" · ");
  if (call.kind === "unknown") {
    return <li className="border-b border-border/50 py-3"><p className="text-sm text-muted-foreground">{t("Not enough games to name a favorite")}</p><p className="mt-0.5 text-xs text-muted-foreground">{others(0)}</p></li>;
  }
  const close = call.kind === "close" && call.second;
  return (
    <li className="border-b border-border/50 py-3">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="min-w-0"><span className="font-medium">{link(call.first)}</span>{close && <> <span className="text-muted-foreground">{t("or")}</span> <span className="font-medium">{link(call.second!)}</span></>}</span>
        <span className="shrink-0 text-right tabular-nums">
          {call.kind === "won" ? <span className="text-xs text-muted-foreground">{t(single ? "went through" : "finished first")}</span>
            : close ? <span className="text-xs text-muted-foreground">{t("too close to call")}</span>
            : <span className="font-semibold">{pct(call.first.winGroup)}</span>}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{t("against")} {others(close ? 2 : 1) || (close ? t("each other") : "")}</p>
    </li>
  );
}

/** strongest favorite first, then groups too close to call, then those without a favorite; finished groups last */
const CALL_ORDER = { favorite: 0, close: 1, unknown: 2, won: 3 };
const byFavorite = (groups: PredGroup[]) => groups.map((g) => ({ g, call: groupCall(g) }))
  .sort((a, b) => CALL_ORDER[a.call.kind] - CALL_ORDER[b.call.kind] || (b.g.teams[0]?.winGroup ?? 0) - (a.g.teams[0]?.winGroup ?? 0)).map((x) => x.g);

/** the favorite in every group, one age group at a time */
export function PlanFavorites({ group, base, note, l }: { group: ScheduledAgeGroup; base: string; note: React.ReactNode; l: L }) {
  const { t } = l;
  return (
    <div>
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {t("Who we expect to win each group, strongest favorite first. A 50% favorite still misses out half the time. When the top two are within 5 points we call it too close, and we don't name a favorite when too many teams have no rating.")}
      </p>
      {note}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {group.divisions.map((d) => (
          <section key={d.label} className="surface min-w-0 p-6">
            <h3 className="heading-sm">{d.level || d.label}</h3>
            <ul className="mt-3 border-t border-border/50">{byFavorite(scheduledGroupPredictions(d)).map((g) => <Call key={g.name} g={g} l={l} />)}</ul>
            <Link prefetch={false} href={divisionHref(base, { gender: group.gender, ageGroup: group.ageGroup, bracket: d.level })} className="mt-4 inline-block text-xs text-primary hover:underline">{t("Every game in this division")}</Link>
          </section>
        ))}
      </div>
    </div>
  );
}
