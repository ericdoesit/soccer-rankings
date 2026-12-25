import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import Link from "next/link";
import { CorrectionLink } from "@/components/correction-link";
import { UpcomingGames } from "@/components/upcoming-games";
import { getUpcomingGames } from "@/lib/upcoming-games";
import { leadersFor } from "@/lib/club-leaders";
import { AGE_ORDER, getClubRow, getLeagueName, type TeamRow } from "@/lib/explore";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LegacyClub } from "./legacy-club";
import { LEAGUES } from "@/lib/directory/leagues";
import { chip } from "@/lib/ui-classes";
import { RANK_RULES } from "@/lib/data";
import { tFor, type T } from "@/lib/i18n";

// "Walnut Creek Surf Soccer Club Blue U12" → "Blue" inside the club's own grid
function shortName(t: TeamRow, clubName: string) {
  const s = t.name.replace(clubName, "").replace(new RegExp(`\\s*${t.ageGroup}$`), "").trim();
  return s || t.ageGroup;
}

function TeamCell({ teams, clubName, t: tr }: { teams: TeamRow[]; clubName: string; t: T }) {
  return (
    <ul className="space-y-1">
      {teams.map((t) => (
        <li key={t.id} className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate">
            <Link href={`/team/${t.id}`} className="hover:text-primary transition-colors" title={t.name}>{shortName(t, clubName)}</Link>
            {t.coach ? <span className="ml-1.5 text-xs text-muted-foreground">{t.coach}</span>
              : t.coachHint && <span className="ml-1.5 text-xs italic text-muted-foreground" title={tr("A guess from the name the team was registered under; not confirmed")}>{tr("Coach?")} {t.coachHint}</span>}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">{t.rank ? `#${t.rank}` : tr("no rank yet")}</span>
        </li>
      ))}
    </ul>
  );
}

/** /club/<slug> (or a club name, for older links): teams by age group × gender */
export async function generateMetadata({ params }: PageProps<"/[lang]/club/[name]">) {
  const key = decodeURIComponent((await params).name);
  return { title: `${getClubRow(key)?.name ?? key} · Youth Soccer Rankings` };
}

export default async function ClubPage({ params, searchParams }: PageProps<"/[lang]/club/[name]">) {
  const { name } = await params;
  const { loc } = (await searchParams) as { loc?: string };
  const { t, lang } = await tFor(params);
  const key = decodeURIComponent(name);
  const club = getClubRow(key);
  if (!club) return <LegacyClub clubName={key} t={t} lang={lang} />;

  const ages = [...new Set(club.teams.map((t) => t.ageGroup))]
    .sort((a, b) => (AGE_ORDER.indexOf(a) + 1 || 99) - (AGE_ORDER.indexOf(b) + 1 || 99));
  // clubs with several locations: ?loc=<location> narrows the grid to one
  const location = club.locations.find((l) => l.name === loc) ?? null;
  const shown = location ? club.teams.filter((t) => t.location === location.name) : club.teams;
  const locHref = (l: string | null) => `/club/${club.slug}${l ? `?loc=${encodeURIComponent(l)}` : ""}`;
  const pill = (on: boolean) =>
    chip(on);
  const cell = (age: string, gender: "Boys" | "Girls") =>
    shown.filter((t) => t.ageGroup === age && t.gender === gender)
      .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
  const ranked = club.teams.filter((t) => t.rank !== null);
  const rec = ranked.reduce((r, t) => [r[0] + t.wins, r[1] + t.losses, r[2] + t.draws], [0, 0, 0]);
  const boys = club.teams.filter((t) => t.gender === "Boys").length;
  // leagues whose member list names this club but whose schedules we haven't collected
  const memberOnly = club.memberOf.filter((l) => !club.leagues.includes(l))
    .map((l) => LEAGUES.find((d) => d.slug === l)).filter((d) => d !== undefined);

  const leaders = leadersFor(club.slug);
  const leadersChecked = leaders.map((l) => l.checked).sort()[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="text-sm text-muted-foreground">
        <Link href="/states" className="hover:text-primary">{t("California")}</Link>
        {club.area && <> / <Link href={`/state/${club.area.slug}`} className="hover:text-primary">{t(club.area.name)}</Link></>}
        {" "}/ {club.name}
      </p>
      <h1 className="display mt-1">{club.name}</h1>
      <CorrectionLink what="club" name={club.name} path={`/club/${encodeURIComponent(club.name)}`} label={t("Send a correction")} className="mt-1" />
      {(club.city || club.website) && (
        <p className="mt-1 text-sm text-muted-foreground">
          {club.city}
          {club.city && club.website && <> &middot; </>}
          {club.website && (
            <a href={club.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              {club.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
            </a>
          )}
        </p>
      )}
      <p className="body-text mt-1 text-muted-foreground">
        {t("{n} teams ({b} boys, {g} girls) · {r} listed", { n: club.teams.length, b: boys, g: club.teams.length - boys, r: ranked.length })}
        {club.bestRank && <> · {t("best rank #{n}", { n: club.bestRank })}</>}
        {ranked.length > 0 && <> · {rec[0]}-{rec[1]}-{rec[2]} {t("WLD")}</>}
      </p>

      {club.leagues.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="lowbrow mr-1">{t("Plays in:")}</span>
          {club.leagues.map((l) => (
            <Link key={l} href={`/league/${l}${club.area ? `?state=${club.area.slug}` : ""}`}>
              <Badge variant="secondary" className="hover:bg-primary hover:text-primary-foreground transition-colors">{getLeagueName(l)}</Badge>
            </Link>
          ))}
        </div>
      )}

      {memberOnly.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="lowbrow mr-1">{t("Member of:")}</span>
          {memberOnly.map((d) => d.website ? (
            <a key={d.slug} href={`https://${d.website}`} target="_blank" rel="noopener noreferrer" title={t("League member list; schedule not collected yet")}>
              <Badge variant="outline" className="hover:bg-muted transition-colors">{d.name}</Badge>
            </a>
          ) : <Badge key={d.slug} variant="outline">{d.name}</Badge>)}
        </div>
      )}

      {leaders.length > 0 && (
        <section className="mt-6">
          <h2 className="lowbrow">{t("Club leadership")}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-8 gap-y-3">
            {leaders.map((l) => (
              <li key={l.name}>
                <p className="text-sm font-semibold">{l.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t(l.role)}{l.side && <> ({t(l.side === "girls" ? "Girls" : "Boys")})</>}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            <a href={leaders[0].url} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">{t("From the club's website")}</a>
            {" "}&middot; {t("checked {d}", { d: new Date(`${leadersChecked}T12:00:00`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric" }) })}
          </p>
        </section>
      )}

      <div className="mt-6">
        <UpcomingGames games={getUpcomingGames(club.teams.map((x) => x.id), 60)} title={t("Upcoming games")} t={t} lang={lang} />
      </div>

      {club.locations.length > 0 && (
        <div className="mt-6">
          <p className="lowbrow">{t("Locations")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href={locHref(null)} scroll={false} className={pill(!location)}>{t("All")} · {club.teams.length}</Link>
            {club.locations.filter((l) => l.teams > 0).map((l) => (
              <Link key={l.name} href={locHref(l.name)} scroll={false} className={pill(location?.name === l.name)} title={l.area ?? undefined}>
                {l.name} · {l.teams}
              </Link>
            ))}
          </div>
          {location?.area && <p className="mt-2 text-xs text-muted-foreground">{location.area}</p>}
          {club.locationSource && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Locations from the club's site; a team's location is read from its name.")}
            </p>
          )}
        </div>
      )}

      <Card className="mt-6">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 w-14 sm:w-16"><ColumnHeading label={t("Age")} tip={t(TIP.ageGroup)} /></th>
                <th className="px-4 py-2"><ColumnHeading label={t("Boys")} tip={t(TIP.boys)} /></th>
                <th className="px-4 py-2"><ColumnHeading label={t("Girls")} tip={t(TIP.girls)} /></th>
              </tr>
            </thead>
            <tbody>
              {ages.filter((age) => cell(age, "Boys").length + cell(age, "Girls").length > 0).map((age) => (
                <tr key={age} className="border-b last:border-b-0 border-border/50 align-top">
                  <td className="px-4 py-2.5 font-semibold">{age}</td>
                  <td className="px-4 py-2.5 w-1/2"><TeamCell teams={cell(age, "Boys")} clubName={club.name} t={t} /></td>
                  <td className="px-4 py-2.5 w-1/2"><TeamCell teams={cell(age, "Girls")} clubName={club.name} t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        {t("Teams that played in the last 15 months. Ranks are within each age group and gender across California. A team gets a rank once it has {n}+ games ({m}+ if it doesn't play in an elite league, N1, State Cup or championship), a schedule above the bottom {p}% of its age group, and a game this season (from Jan 1 for U15+).", { n: RANK_RULES.minGames, m: RANK_RULES.minGamesOther, p: Math.round(RANK_RULES.minSchedulePercentile * 100) })}
      </p>
    </div>
  );
}
