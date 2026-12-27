import { getUpcomingEvents, hasEventPage } from "@/lib/events";
import { leagueSlugForEvent } from "@/lib/explore";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AGE_ORDER, areaBySlug } from "@/lib/explore";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { homeRankLabel } from "@/lib/data";
import { getLeaguePage } from "@/lib/page-data";
import { SCOPE } from "@/lib/scope";
import { getLeagueAccuracy } from "@/lib/league-accuracy";
import { PredictionAccuracy } from "@/components/league/prediction-accuracy";
import { LeagueTierSection } from "@/components/league/league-tiers";
import { LeagueClubTable, LeagueTeamTable } from "@/components/league/league-tables";
import { chip } from "@/lib/ui-classes";
import { numberLocale, tFor } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/league/[slug]">) {
  const { t } = await tFor(params);
  const league = getLeaguePage((await params).slug);
  return league ? { title: `${t("{l} rankings", { l: league.name })} · Youth Soccer Rankings` } : {};
}

export default async function LeaguePage({ params, searchParams }: PageProps<"/[lang]/league/[slug]">) {
  const { slug } = await params;
  const l = await tFor(params);
  const { t } = l;
  const { state, age: ageParam, gender: genderParam, level: levelParam } = (await searchParams) as { state?: string; age?: string; gender?: string; level?: string };
  // precomputed with the data build (src/lib/page-data.ts): a cold server skips the snapshot
  const league = getLeaguePage(slug);
  if (!league) notFound();
  const area = state ? areaBySlug(state) : null;

  const rows = league.clubs
    .map((club) => {
      const teams = club.teams;
      const ages = [...new Set(teams.map((t) => t.ageGroup))].sort((a, b) => AGE_ORDER.indexOf(a) - AGE_ORDER.indexOf(b));
      const best = teams.reduce<number | null>((m, t) => (t.rank !== null && (m === null || t.rank < m) ? t.rank : m), null);
      return { club, teams, ages, best };
    })
    .filter((r) => !area || r.club.area?.code === area.code)
    .sort((a, b) => b.teams.length - a.teams.length);
  const teamCount = rows.reduce((n, r) => n + r.teams.length, 0);

  // Rankings within the league (SoCal, NorCal Premier): every rated team, by age + gender
  const lr = league.rankings;
  const groupKeys = lr ? Object.keys(lr.groups) : [];
  const genders = (["Boys", "Girls"] as const).filter((g) => groupKeys.some((k) => k.endsWith(`|${g}`)));
  const gender = genders.find((g) => g === genderParam) ?? genders[0];
  const ages = gender ? groupKeys.filter((k) => k.endsWith(`|${gender}`)).map((k) => k.split("|")[0])
    .sort((a, b) => AGE_ORDER.indexOf(a) - AGE_ORDER.indexOf(b)) : [];
  const age = ages.find((a) => a === ageParam) ?? (ages.includes("U13") ? "U13" : ages[0]);
  const group = lr && gender && age ? lr.groups[`${age}|${gender}`] ?? [] : [];
  const LEVEL_ORDER = ["Premier", "Elite", "Gold", "Champions", "Division 1", "Division 2", "Division 3", "Silver", "Bronze", "Copper", "Classic", "Select"];
  const levels = [...new Set(group.map((r) => r.level).filter((l): l is string => !!l))]
    .sort((a, b) => (LEVEL_ORDER.indexOf(a) + 1 || 99) - (LEVEL_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
  const level = levels.find((l) => l === levelParam) ?? null;
  // rank stays the team's place among all teams of its age group; the level filter only hides rows
  const ranked = level ? group.filter((r) => r.level === level) : group;
  const rankHref = (a: string, g: string, l: string | null = null) => {
    const q = new URLSearchParams();
    if (state) q.set("state", state);
    q.set("age", a); q.set("gender", g);
    if (l) q.set("level", l);
    return `/league/${slug}?${q}#rankings`;
  };
  const pill = chip;
  const accuracy = getLeagueAccuracy(slug);
  const season = league.seasons[0];

  const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(numberLocale(l.lang), { month: "short", day: "numeric", year: "numeric" });
  const nextEvent = getUpcomingEvents().events
    .filter((e) => { const s = leagueSlugForEvent(e.name); return s === league.slug || (league.slug === "socal-soccer-league" && s === "cal-south-state-cup"); })
    .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="text-sm text-muted-foreground">
        <Link href="/states" className="hover:text-primary">{t("California")}</Link>
        {area && <> / <Link href={`/state/${area.slug}`} className="hover:text-primary">{t(area.name)}</Link></>}
        {" "}/ {league.name}
      </p>
      <h1 className="display mt-1">{league.name}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {league.tier && league.tier !== "CUP" && <Badge variant="secondary">{league.tier}</Badge>}
        {league.kind === "cup" && <Badge variant="secondary">{t("Cup")}</Badge>}
        <span>{t("{s} season", { s: season.season })}</span>
        <span>&middot;</span>
        <span>{t("{c} clubs · {n} teams", { c: rows.length, n: teamCount.toLocaleString() })}{area ? ` ${t("from {a}", { a: area.name })}` : ""}</span>
        {league.def?.website && (
          <>
            <span>&middot;</span>
            <a href={`https://${league.def.website}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              {league.def.website}
            </a>
          </>
        )}
      </div>
      {nextEvent && (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Next event:")}{" "}
          {hasEventPage(nextEvent)
            ? <Link href={`/events/${nextEvent.id}`} className="font-medium text-primary hover:underline">{nextEvent.name}</Link>
            : <span className="font-medium text-foreground">{nextEvent.name}</span>}
          {" · "}{nextEvent.start && fmtDay(nextEvent.start)}{nextEvent.end ? ` – ${fmtDay(nextEvent.end)}` : ""}{nextEvent.datesTentative ? ` (${t("Tentative").toLowerCase()})` : ""}
        </p>
      )}
      {area && (
        <p className="mt-2 text-sm">
          <Link href={`/league/${league.slug}`} className="text-primary hover:underline">{t("Show clubs from every state")}</Link>
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {t("Schedules:")} {season.events.join(" · ")}
        {league.seasons.length > 1 && <> ({t("earlier seasons:")} {league.seasons.slice(1).map((s) => s.season).join(", ")})</>}
      </p>

      {lr?.tiers && !area && <LeagueTierSection tiers={lr.tiers} t={t} />}

      {accuracy && <PredictionAccuracy acc={accuracy} leagueName={league.name} l={l} />}

      {lr && ranked.length > 0 && (
        <Card className="mt-6 gap-0 pb-0" id="rankings">
          <CardHeader>
            <CardTitle className="heading-sm">{t("{l} rankings", { l: league.name })} · {lr.season}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {t("Every team playing {e} that has a rating, ranked by rating within its age group.", { e: lr.events.join(t(" and ")) })}{" "}
              {t("Ratings use all of a team's games, not just league games. The record is league games only. State Ranking is the team's place among listed teams in its own state. Search finds a club or team in this age group.")}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {genders.map((g) => <Link key={g} href={rankHref(age!, g)} scroll={false} className={pill(g === gender)}>{t(g)}</Link>)}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {ages.map((a) => <Link key={a} href={rankHref(a, gender!)} scroll={false} className={pill(a === age)}>{a}</Link>)}
            </div>
            {levels.length > 1 && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{lr.tiers ? t("Tier:") : t("Flight:")}</span>
                <Link href={rankHref(age!, gender!)} scroll={false} className={pill(!level)}>{t("All")}</Link>
                {levels.map((l) => <Link key={l} href={rankHref(age!, gender!, l)} scroll={false} className={pill(l === level)}>{l}</Link>)}
                {level && <span className="text-xs text-muted-foreground">{t("# is the team's place among all {age} {g} in the league", { age: age ?? "", g: t(gender.toLowerCase()) })}</span>}
              </div>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <LeagueTeamTable key={`${age}|${gender}|${level ?? ""}`} rows={ranked.map((r) => ({ ...r, stateRank: r.westRank ? `${SCOPE.code} #${r.westRank}` : homeRankLabel(r.teamId) }))}
              caption={t("{n} {level}{age} {g} teams", { n: ranked.length.toLocaleString(), level: level ? `${level} ` : "", age: age ?? "", g: t(gender!.toLowerCase()) })} />
          </CardContent>
        </Card>
      )}

      <Card className="mt-6 gap-0 pb-0">
        <CardHeader><CardTitle className="heading-sm">{t("Clubs")}</CardTitle></CardHeader>
        <CardContent className="p-0">
          <LeagueClubTable
            caption={t("{c} clubs · {n} teams", { c: rows.length.toLocaleString(), n: teamCount.toLocaleString() })}
            rows={rows.map(({ club, teams, ages, best }) => ({
              slug: club.slug, club: club.name, state: club.area?.short ?? null, teams: teams.length,
              ages: ages.length > 1 ? `${ages[0]}–${ages[ages.length - 1]}` : (ages[0] ?? "—"), best,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
