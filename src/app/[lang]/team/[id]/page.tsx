import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import { leagueSlugForEvent } from "@/lib/explore";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTeamById, getVisitingIds, getHomeRank, getRankRange, getRankings } from "@/lib/data";
import { getTeamContext } from "@/lib/team-context";
import { getListedRank, getTeamClubInfo } from "@/lib/explore";
import { STATE_NAMES } from "@/lib/directory/geo";
import { coachFor, coachHintFor } from "@/lib/team-coaches";
import { CorrectionLink } from "@/components/correction-link";
import { getRatingHistory } from "@/lib/rating-history";
import { RatingHistory } from "@/components/team/rating-history";
import { UpcomingGames } from "@/components/upcoming-games";
import { getUpcomingGames } from "@/lib/upcoming-games";
import { FollowButton } from "@/components/follow-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { numberLocale, tFor } from "@/lib/i18n";
import { CLUB_NOTE } from "@/lib/club-note";
import { reasonT } from "@/lib/reason-text";
import { prettyEventName } from "@/lib/event-name";

// Cached after the first visit and rebuilt at most once a week (the data only changes when a new data
// release is published, which also resets the cache). Pages built on demand: none are prebuilt at deploy.
// Without this every visit, including every crawler hit, ran a function.
export const revalidate = 604800;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: PageProps<"/[lang]/team/[id]">) {
  const team = getTeamById(parseInt((await params).id));
  return team ? { title: `${team.name}${team.name.includes(team.ageGroup) ? "" : ` ${team.ageGroup}`} · Youth Soccer Rankings` } : {};
}

export default async function TeamPage({ params }: PageProps<"/[lang]/team/[id]">) {
  const { id } = await params;
  const { t, lang } = await tFor(params);
  const G = (g: string) => t(g);
  const team = getTeamById(parseInt(id));
  if (!team) notFound();

  const formBadge = (result: "W" | "L" | "D") => {
    const colors = {
      W: "bg-green-600 text-white",
      L: "bg-red-600 text-white",
      D: "bg-yellow-600 text-white",
    };
    return (
      <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${colors[result]}`}>
        {lang === "es" ? { W: "G", L: "P", D: "E" }[result] : result}
      </span>
    );
  };

  const recentForm = team.games.slice(0, 5);
  const westRank = getListedRank(team.id);
  // a team from another state that played California events (src/lib/scope.ts)
  const visiting = westRank === null && getVisitingIds().has(team.id);
  // …and its rank in its own state
  const homeRank = westRank === null ? getHomeRank(team.id) : null;
  const range = westRank !== null || homeRank !== null ? getRankRange(team) : null;
  // denominator for the rank card so parents immediately know "#222 of 1,061"
  const peerCount = westRank !== null
    ? getRankings({ region: "CA", ageGroup: team.ageGroup, gender: team.gender }).length
    : homeRank !== null
      ? getRankings({ region: team.state, ageGroup: team.ageGroup, gender: team.gender }).length
      : 0;
  const likely = range && range[0] !== range[1] && <p className="mt-1 text-xs text-muted-foreground">{t("likely {a}–{b}", { a: range[0], b: range[1] })}</p>;
  const ctx = getTeamContext(team.extTeamId, !!team.clubVerified);
  // club page and location (chapter) for clubs with several locations
  const clubInfo = team.clubVerified ? getTeamClubInfo(team.id, team.club, team.name) : null;
  const clubHref = clubInfo ? `/club/${clubInfo.slug}` : `/club/${encodeURIComponent(team.club)}`;
  const coach = coachFor(team.extTeamId);
  const coachHint = coachHintFor(team.extTeamId);
  const locHref = clubInfo?.location ? `${clubHref}?loc=${encodeURIComponent(clubInfo.location)}` : null;

  // Records by season (Aug 1 – Jul 31). Rosters turn over each August, so the headline
  // record is this season's; earlier seasons are listed separately below.
  const seasonOf = (date: string) => {
    const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
    const start = m >= 8 ? y : y - 1;
    return `${start}-${String(start + 1).slice(2)}`;
  };
  const now = new Date();
  const currentSeason = seasonOf(now.toISOString().slice(0, 10));
  const seasons = new Map<string, { w: number; d: number; l: number; gf: number; ga: number; events: Map<string, number> }>();
  for (const g of team.games) {
    if (!g.date) continue;
    const k = seasonOf(g.date);
    const x = seasons.get(k) ?? { w: 0, d: 0, l: 0, gf: 0, ga: 0, events: new Map<string, number>() };
    if (g.result === "W") x.w++; else if (g.result === "L") x.l++; else x.d++;
    x.gf += g.teamScore; x.ga += g.opponentScore;
    if (g.tournamentName) x.events.set(g.tournamentName, (x.events.get(g.tournamentName) ?? 0) + 1);
    seasons.set(k, x);
  }
  const seasonRows = [...seasons].sort((a, b) => b[0].localeCompare(a[0]));
  const cur = seasons.get(currentSeason) ?? { w: 0, d: 0, l: 0, gf: 0, ga: 0, events: new Map<string, number>() };
  // the season so far, week by week; each event marked on its first day
  const history = getRatingHistory(team.id, team.gender, team.ageGroup);
  const eventStart = new Map<string, string>();
  for (const g of team.games) if (g.date && g.tournamentName && seasonOf(g.date) === currentSeason && g.date < (eventStart.get(g.tournamentName) ?? "9")) eventStart.set(g.tournamentName, g.date);
  const seasonEvents = [...eventStart].map(([name, date]) => ({ name, date }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Team Header */}
      <div className="mb-8">
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className="display">{team.name}</h1>
            <CorrectionLink what="team" name={team.name} path={`/team/${team.id}`} label={t("Send a correction")} className="mt-2" />
            <p className="lead mt-3">
              {team.clubVerified ? (
                <>
                  <Link href={clubHref} className="hover:text-primary transition-colors">{team.club}</Link>{team.clubLikely && <span title={t(CLUB_NOTE)}>*</span>}
                  {locHref && <> &middot; <Link href={locHref} className="hover:text-primary transition-colors">{clubInfo!.location}</Link></>}
                </>
              ) : (
                // listed without a club: its stand-in "club" is a piece of its own name
                <span>{t("Club not listed")}{ctx?.likelyClub ? ` (${t("possibly {c}", { c: ctx.likelyClub.club })})` : ""}</span>
              )}
              {" "}&middot; {team.state} &middot; {team.ageGroup} {G(team.gender)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-3 text-right">
            <FollowButton teamId={team.id} />
            <div>
              <p className="stat-number">{team.score.toFixed(1)}</p>
              <p className="lowbrow mt-1">{t("Rating")}</p>
              <p className="mt-0.5 max-w-[11rem] text-[11px] leading-snug text-muted-foreground">{t("Goals vs average (higher is stronger)")}</p>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Card>
            <CardContent className="text-center">
              {westRank !== null ? (
                <>
                  <p className="text-2xl font-bold">#{westRank}</p>
                  {peerCount >= westRank && <p className="text-xs text-muted-foreground">{t("of {n}", { n: peerCount.toLocaleString(numberLocale(lang)) })}</p>}
                  <p className="lowbrow mt-1">{t("California")} {team.ageGroup} {G(team.gender)}</p>
                  {likely}
                </>
              ) : homeRank !== null ? (
                <>
                  <p className="text-2xl font-bold">#{homeRank}</p>
                  {peerCount >= homeRank && <p className="text-xs text-muted-foreground">{t("of {n}", { n: peerCount.toLocaleString(numberLocale(lang)) })}</p>}
                  <p className="lowbrow mt-1">{STATE_NAMES[team.state as keyof typeof STATE_NAMES]} {team.ageGroup} {G(team.gender)}</p>
                  {likely}
                  {visiting && <p className="mt-1 text-xs text-muted-foreground">{t("Visiting: plays California events")}</p>}
                </>
              ) : visiting ? (
                <>
                  <p className="text-2xl font-bold">{t("Visiting")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t("from {s}: plays California events, no California rank", { s: team.state })}</p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-bold text-muted-foreground">{t("No rank yet")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{team.notRankedReason ? reasonT(team.notRankedReason, t) : t("not enough games")}</p>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <p className="text-2xl font-bold">{cur.w + cur.d + cur.l}</p>
              <p className="lowbrow mt-1">{t("Games")} {currentSeason}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <p className="text-2xl font-bold text-green-500">{cur.w}</p>
              <p className="lowbrow mt-1">{t("Wins")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <p className="text-2xl font-bold text-red-500">{cur.l}</p>
              <p className="lowbrow mt-1">{t("Losses")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <p className="text-2xl font-bold text-yellow-500">{cur.d}</p>
              <p className="lowbrow mt-1">{t("Draws")}</p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Form */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground mr-1">{t("Form:")}</span>
            {recentForm.map((g) => (
              <Link key={g.id} href={`/match/${g.id}`}>
                {formBadge(g.result)}
              </Link>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("Record covers all {s} games (league, tournaments and cups).", { s: currentSeason })}</p>
        </div>
      </div>

      {history && history.length >= 3 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="heading-sm">{t("This season, week by week")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RatingHistory points={history} events={seasonEvents} lang={lang} />
            <p className="mt-3 text-xs text-muted-foreground">
              {t("Each week uses only games played before that Monday. The rank is the team's place among today's listed California teams of its age group and gender.")}
            </p>
          </CardContent>
        </Card>
      )}

      <UpcomingGames games={getUpcomingGames([team.id])} title={t("Upcoming games")} t={t} lang={lang} />

      {/* About this team */}
      {ctx && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="heading-sm">{t("About this team")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="lowbrow">{t("Club")}</p>
              {team.clubVerified ? (
                <>
                  <p className="mt-1"><Link href={clubHref} className="hover:text-primary">{team.club}</Link>{team.clubLikely && "*"}</p>
                  {team.clubLikely && <p className="mt-1 text-xs text-muted-foreground">* {t(CLUB_NOTE)}</p>}
                  {locHref && (
                    <p className="lead mt-3">
                      {t("Location:")} <Link href={locHref} className="text-foreground hover:text-primary">{clubInfo!.location}</Link>
                      {clubInfo!.area && <span className="text-xs"> ({clubInfo!.area})</span>}
                    </p>
                  )}
                </>
              ) : (
                <div className="mt-1">
                  <p>{t("Not listed. The team is registered without a club.")}</p>
                  {ctx.likelyClub && (
                    <p className="lead mt-3">
                      {t("Possibly")} <span className="font-medium text-foreground">{ctx.likelyClub.club}</span>: {t("its teams play {n} home games at {f}, this team's home field.", { n: ctx.likelyClub.games, f: ctx.likelyClub.field })}
                    </p>
                  )}
                </div>
              )}
            </div>
            {ctx.otherNames.length > 0 && (
              <div>
                <p className="lowbrow">{t("Also listed as")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{ctx.otherNames.join(" · ")}</p>
              </div>
            )}
            {(coach || coachHint) && (
              <div>
                <p className="lowbrow">{t("Head coach")}</p>
                {coach
                  ? <p className="mt-1">{coach}</p>
                  : <p className="mt-1 italic text-muted-foreground" title={t("A guess from the name the team was registered under; not confirmed")}>{coachHint} <span className="text-xs">({t("unconfirmed")})</span></p>}
              </div>
            )}
            {ctx.divisions.length > 0 && (
              <div>
                <p className="lowbrow">{t("This season")}</p>
                <ul className="mt-1 space-y-0.5">
                  {ctx.divisions.map((d) => <li key={d.event + d.division}>{prettyEventName(d.event)} · <span className="text-muted-foreground">{d.division}</span></li>)}
                </ul>
              </div>
            )}
            {ctx.homeFields.length > 0 && (
              <div>
                <p className="lowbrow">{t("Home fields")}</p>
                <ul className="mt-1 space-y-0.5">
                  {ctx.homeFields.map((f) => <li key={f.field}>{f.field} <span className="text-xs text-muted-foreground">({t("{n} games", { n: f.games })})</span></li>)}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Season by season */}
      {seasonRows.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="heading-sm">{t("By season")}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {t("Seasons run Aug 1 – Jul 31. Rosters change between seasons, so earlier records may be a different group of players. The rating counts recent games most: game weight halves every 105 days, and prior-season games count at a quarter of their weight.")}
            </p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2"><ColumnHeading label={t("Season")} tip={t(TIP.season)} /></th>
                    <th className="px-4 py-2 text-right"><ColumnHeading label={t("Games")} tip={t(TIP.gamesSeason)} /></th>
                    <th className="px-4 py-2 text-right"><ColumnHeading label={t("WLD")} tip={t(TIP.wldSeason)} /></th>
                    <th className="px-4 py-2 text-right"><ColumnHeading label={t("GF-GA")} tip={t(TIP.gfgaSeason)} /></th>
                    <th className="px-4 py-2 hidden sm:table-cell"><ColumnHeading label={t("Main competitions")} tip={t(TIP.competitions)} /></th>
                  </tr>
                </thead>
                <tbody>
                  {seasonRows.map(([season, x]) => (
                    <tr key={season} className="border-b last:border-b-0 border-border/50">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">{season}{season === currentSeason && <span className="ml-1.5 text-xs text-muted-foreground">({t("current")})</span>}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{x.w + x.d + x.l}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{x.w}-{x.l}-{x.d}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{x.gf}-{x.ga}</td>
                      <td className="px-4 py-2.5 hidden sm:table-cell text-xs text-muted-foreground">
                        {[...x.events].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => e).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Game History */}
      <Card>
        <CardHeader>
          <CardTitle className="heading-sm">{t("Game history")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2"><ColumnHeading label={t("Date")} tip={t(TIP.date)} /></th>
                  <th className="px-4 py-2"><ColumnHeading label={t("Opponent")} tip={t(TIP.opponent)} /></th>
                  <th className="px-4 py-2 text-center"><ColumnHeading label={t("Result")} tip={t(TIP.result)} /></th>
                  <th className="px-4 py-2 text-center"><ColumnHeading label={t("Score")} tip={t(TIP.score)} /></th>
                  <th className="px-4 py-2 hidden sm:table-cell"><ColumnHeading label={t("Event")} tip={t(TIP.event)} /></th>
                </tr>
              </thead>
              <tbody>
                {team.games.map((game) => (
                  <tr
                    key={game.id}
                    className="border-b last:border-b-0 border-border/50 hover:bg-muted/50 transition-colors"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground" data-sort={game.date.replaceAll("-", "")}>{new Date(`${game.date}T12:00:00Z`).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</td>
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/team/${game.opponentId}`}
                        className="hover:text-primary transition-colors"
                      >
                        {game.opponentName}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {formBadge(game.result)}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold">
                      <Link
                        href={`/match/${game.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {game.teamScore} - {game.opponentScore}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground text-xs">
                      {game.tournamentName && (
                        <Link href={leagueSlugForEvent(game.tournamentName) ? `/league/${leagueSlugForEvent(game.tournamentName)}` : `/tournament/${encodeURIComponent(game.tournamentName)}`}
                          className="hover:text-primary hover:underline transition-colors">
                          {prettyEventName(game.tournamentName)}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
