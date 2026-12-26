import Link from "next/link";
import { getTeamName } from "@/lib/data";
import { formatDates } from "@/lib/events";
import { chip } from "@/lib/ui-classes";
import type { T, Locale } from "@/lib/i18n";
import type { TournamentView } from "@/lib/tournament-view";
import { getEventClubs, type ClubTeam, type EventClub } from "@/lib/event-clubs";
import { ClubFinder, type FinderClub } from "@/components/tournament/club-finder";
import { SideTag } from "@/components/tournament/side-tag";

type L = { t: T; lang: Locale };

const ageSpan = (teams: ClubTeam[]) => {
  const n = [...new Set(teams.map((t) => t.ageGroup))].map((a) => ({ a, v: parseInt(a.slice(1), 10) || 99 })).sort((x, y) => x.v - y.v);
  return n.length > 1 ? `${n[0].a}–${n[n.length - 1].a}` : n[0]?.a ?? "";
};

/** beside an HG/AD badge and an age, "Weston FC MLS NEXT AD U14" only needs "Weston FC" */
const shortName = (name: string, side: string | null) => (side ? name.replace(/\s+MLS NEXT\b.*$/i, "") || name : name);
/** groups we worked out from who played whom ("… · group 6") are not the event's own: no number, no place */
const OWN_GROUP = /\s*·\s*group \d+$/;

function TeamCard({ team, base, l }: { team: ClubTeam; base: string; l: L }) {
  const { t, lang } = l;
  return (
    <article className="surface flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-sm bg-foreground px-1.5 py-0.5 text-xs font-medium text-background">{t(team.gender)} {team.ageGroup}</span>
        <SideTag side={team.side} t={t} />
        <span className="ml-auto text-sm font-semibold tabular-nums" title={t("Wins, losses, draws")}>{team.w}-{team.l}-{team.d}</span>
      </div>
      <h3 className="mt-3 text-sm font-medium"><Link href={`/team/${team.id}`} className="hover:text-primary">{shortName(team.name, team.side)}</Link>
        {team.stateRank && <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">{team.stateRank}</span>}</h3>
      <ul className="mt-3 divide-y divide-border/50 border-t border-border/50">
        {team.games.map((g) => (
          <li key={g.id}>
            <Link prefetch={false} href={`/match/${g.id}`} className="flex items-center gap-3 py-2 text-sm hover:bg-muted/50">
              <span className="w-14 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDates(g.date, null, lang).replace(/,? (de )?\d{4}$/, "")}</span>
              <span className="min-w-0 flex-1 truncate">{shortName(getTeamName(g.opponent), g.side)}</span>
              <SideTag side={g.side} t={t} />
              <span className={`shrink-0 tabular-nums ${g.us > g.them ? "font-semibold" : "text-muted-foreground"}`}>{t(g.us > g.them ? "Won" : g.us < g.them ? "Lost" : "Tied")} {g.us}–{g.them}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-1 border-t border-border/50 pt-3">
        {team.groups.map((g) => (
          <Link key={g.anchor} prefetch={false} href={`${base}?view=divisions&age=${encodeURIComponent(g.ageKey)}#${g.anchor}`} className="flex justify-between gap-3 text-xs text-primary hover:underline">
            <span className="min-w-0 truncate">{OWN_GROUP.test(g.label) ? t("Table with these opponents") : g.label}</span>
            {!OWN_GROUP.test(g.label) && <span className="shrink-0 tabular-nums">{t("{a} of {b}", { a: g.place, b: g.of })}</span>}
          </Link>
        ))}
      </div>
    </article>
  );
}

export function ClubView({ v, club, age, l }: { v: TournamentView; club: string | null; age: string | null; l: L }) {
  const { t } = l;
  const base = `/tournament/${encodeURIComponent(v.name)}`;
  const { clubs, unmatched } = getEventClubs(v);
  const picked = club ? [...clubs, ...unmatched].find((c) => c.key === club) : undefined;

  if (!picked) {
    const row = (c: EventClub): FinderClub => ({ key: c.key, name: c.name, state: c.state, teams: c.teams.length, ages: ageSpan(c.teams) });
    return <ClubFinder base={base} sections={[
      { title: "California clubs", clubs: clubs.filter((c) => c.california).map(row) },
      { title: "Clubs from elsewhere", clubs: clubs.filter((c) => !c.california).map(row) },
      { title: "Teams entered without a club name", clubs: unmatched.map(row) },
    ].filter((s) => s.clubs.length)} />;
  }

  const ages = [...new Map(picked.teams.map((x) => [`${x.gender}|${x.ageGroup}`, x])).entries()];
  const teams = ages.some(([k]) => k === age) ? picked.teams.filter((x) => `${x.gender}|${x.ageGroup}` === age) : picked.teams;
  const on = teams.length !== picked.teams.length || ages.length === 1 ? age : null;
  const href = `${base}?club=${encodeURIComponent(picked.key)}`;
  return (
    <div>
      <Link href={`${base}?view=clubs`} className="text-sm text-primary hover:underline">&larr; {t("All clubs at this event")}</Link>
      <h2 className="heading mt-4">{picked.name}</h2>
      <p className="lowbrow mt-2 mb-5">
        {picked.state && <>{picked.state} · </>}{picked.teams.length === 1 ? t("1 team") : t("{n} teams", { n: picked.teams.length })}
        {picked.slug && <> · <Link href={`/club/${picked.slug}`} className="text-primary hover:underline">{t("Club page")}</Link></>}
      </p>
      {ages.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link href={href} scroll={false} className={chip(!on)}>{t("All ages")}</Link>
          {ages.map(([k, x]) => <Link key={k} href={`${href}&age=${encodeURIComponent(k)}`} scroll={false} className={chip(on === k)}>{x.gender === "Girls" ? "G" : "B"}{x.ageGroup}</Link>)}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {teams.map((x) => <TeamCard key={x.id} team={x} base={base} l={l} />)}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        {Object.keys(v.sides).length > 0 && <>{t("HG is the MLS NEXT Homegrown Division and AD is the Academy Division: the one each team played for here.")} </>}
        {t("Records are wins, losses and draws at this event. The link under each team opens the table it played in.")}
      </p>
    </div>
  );
}
