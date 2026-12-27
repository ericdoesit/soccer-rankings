import Link from "next/link";
import { notFound } from "next/navigation";
import { getMatchById } from "@/lib/data";
import { clubSlugFor, stateRankLabel } from "@/lib/explore";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { tFor, type Locale } from "@/lib/i18n";
import { CLUB_NOTE } from "@/lib/club-note";
import { prettyEventName } from "@/lib/event-name";

function FormBadge({ result, lang }: { result: "W" | "L" | "D"; lang: Locale }) {
  const colors = {
    W: "bg-green-600 text-white",
    L: "bg-red-600 text-white",
    D: "bg-yellow-600 text-white",
  };
  return (
    <span
      className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${colors[result]}`}
    >
      {lang === "es" ? { W: "G", L: "P", D: "E" }[result] : result}
    </span>
  );
}

// Cached after the first visit and rebuilt at most once a week (the data only changes when a new data
// release is published, which also resets the cache). Pages built on demand: none are prebuilt at deploy.
// Without this every visit, including every crawler hit, ran a function.
export const revalidate = 604800;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: PageProps<"/[lang]/match/[id]">) {
  const m = getMatchById(parseInt((await params).id));
  return m ? { title: `${m.team1.name} vs ${m.team2.name} · Youth Soccer Rankings` } : {};
}

export default async function MatchPage({ params }: PageProps<"/[lang]/match/[id]">) {
  const { id } = await params;
  const { t, lang } = await tFor(params);
  const match = getMatchById(parseInt(id));
  if (!match) notFound();

  const predictedDiff =
    match.team1Ranking && match.team2Ranking
      ? match.team1Ranking.score - match.team2Ranking.score
      : null;

  const r1 = match.team1Ranking;
  const r2 = match.team2Ranking;
  const t1Rank = stateRankLabel(match.team1.id);
  const t2Rank = stateRankLabel(match.team2.id);
  const t1ClubSlug = match.team1.clubVerified ? clubSlugFor(match.team1.club) : null;
  const t2ClubSlug = match.team2.clubVerified ? clubSlugFor(match.team2.club) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Match Header + Rankings — single card */}
      <Card className="mb-6">
        <CardContent>
          {/* Tournament + Date */}
          <div className="mb-4 text-center text-xs text-muted-foreground">
            {prettyEventName(match.tournamentName)} &middot; {match.date}
          </div>

          {/* Score Row */}
          <div className="flex items-center justify-center gap-6 sm:gap-10">
            <div className="flex-1 text-right">
              <Link
                href={`/team/${match.team1.id}`}
                className="text-lg font-bold hover:text-primary transition-colors"
              >
                {match.team1.name}
              </Link>
              <p className="text-xs text-muted-foreground">
                {t1ClubSlug ? (
                  <Link
                    href={`/club/${t1ClubSlug}`}
                    className="hover:text-primary transition-colors"
                  >
                    {match.team1.club}{match.team1.clubLikely && <span title={t(CLUB_NOTE)}>*</span>}
                  </Link>
                ) : (
                  <span>{match.team1.clubVerified ? match.team1.club : t("Club not listed")}</span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-4xl font-bold ${
                  match.team1Score > match.team2Score
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {match.team1Score}
              </span>
              <span className="text-xl text-muted-foreground">-</span>
              <span
                className={`text-4xl font-bold ${
                  match.team2Score > match.team1Score
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {match.team2Score}
              </span>
            </div>

            <div className="flex-1 text-left">
              <Link
                href={`/team/${match.team2.id}`}
                className="text-lg font-bold hover:text-primary transition-colors"
              >
                {match.team2.name}
              </Link>
              <p className="text-xs text-muted-foreground">
                {t2ClubSlug ? (
                  <Link
                    href={`/club/${t2ClubSlug}`}
                    className="hover:text-primary transition-colors"
                  >
                    {match.team2.club}{match.team2.clubLikely && <span title={t(CLUB_NOTE)}>*</span>}
                  </Link>
                ) : (
                  <span>{match.team2.clubVerified ? match.team2.club : t("Club not listed")}</span>
                )}
              </p>
            </div>
          </div>

          <div className="mt-2 text-center">
            <Badge variant="secondary">{t("FT")}</Badge>
          </div>

          {/* Rankings Comparison — centered under score */}
          {r1 && r2 && (
            <div className="mt-6 border-t border-border pt-5">
              <table className="keep-align w-full max-w-2xl mx-auto text-sm table-fixed">
                <colgroup>
                  <col className="w-[40%]" />
                  <col className="w-[20%]" />
                  <col className="w-[40%]" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="pb-2 text-center font-medium text-foreground">
                      <Link href={`/team/${match.team1.id}`} className="hover:text-primary transition-colors">
                        {match.team1.name}
                      </Link>
                    </th>
                    <th className="pb-2"></th>
                    <th className="pb-2 text-center font-medium text-foreground">
                      <Link href={`/team/${match.team2.id}`} className="hover:text-primary transition-colors">
                        {match.team2.name}
                      </Link>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { left: r1.score.toFixed(1), label: t("Rating"), right: r2.score.toFixed(1) },
                    { left: t1Rank ?? t("No rank yet"), label: t("State Ranking"), right: t2Rank ?? t("No rank yet") },
                    { left: `${r1.wins}-${r1.losses}-${r1.draws}`, label: t("Record (WLD)"), right: `${r2.wins}-${r2.losses}-${r2.draws}` },
                    { left: String(r1.gamesPlayed), label: t("Games"), right: String(r2.gamesPlayed) },
                  ].map((row) => (
                    <tr key={row.label} className="border-t border-border/30">
                      <td className="py-2.5 text-center font-semibold text-foreground">{row.left}</td>
                      <td className="py-2.5 text-center"><span className="lowbrow">{row.label}</span></td>
                      <td className="py-2.5 text-center font-semibold text-foreground">{row.right}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Predicted Margin */}
              {predictedDiff !== null && (
                <div className="mt-4 rounded-[10px] bg-muted p-3 text-center max-w-sm mx-auto">
                  <p className="lowbrow">{t("Predicted margin")}</p>
                  <p className="text-lg font-bold mt-1">
                    {predictedDiff > 0
                      ? t("{c} by {g}", { c: match.team1.name, g: predictedDiff.toFixed(1) })
                      : predictedDiff < 0
                        ? t("{c} by {g}", { c: match.team2.name, g: Math.abs(predictedDiff).toFixed(1) })
                        : t("Even match")}
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Head to Head */}
      <Card className="mb-6">
        <CardContent>
          <h2 className="heading-sm mb-4">{t("Head to head")}</h2>
          {match.h2hGames.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("No previous meetings found.")}
            </p>
          ) : (
            <div className="space-y-2">
              {match.h2hGames.map((g) => {
                const t1Won = g.team1Id === match.team1.id
                  ? g.team1Score > g.team2Score
                  : g.team2Score > g.team1Score;
                const t1Score = g.team1Id === match.team1.id ? g.team1Score : g.team2Score;
                const t2Score = g.team1Id === match.team1.id ? g.team2Score : g.team1Score;

                return (
                  <Link
                    key={g.id}
                    href={`/match/${g.id}`}
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl bg-card p-3 shadow-[var(--surface-shadow)] text-sm hover:bg-muted/50 transition-colors"
                  >
                    <div className="text-left">
                      <span className={`font-semibold ${t1Won ? "text-foreground" : "text-muted-foreground"}`}>
                        {match.team1.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">{g.date}</span>
                    </div>
                    <span className="font-semibold text-base px-2">
                      {t1Score} - {t2Score}
                    </span>
                    <div className="text-right">
                      <span className={`font-semibold ${!t1Won && t1Score !== t2Score ? "text-foreground" : "text-muted-foreground"}`}>
                        {match.team2.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">&rarr; {t("View match")}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Team Form — side by side */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("{n} Form", { n: match.team1.name })}</h2>
            <div className="mb-3 flex gap-1">
              {match.team1Form.map((g) => (
                <Link key={g.id} href={`/match/${g.id}`}>
                  <FormBadge result={g.result} lang={lang} />
                </Link>
              ))}
            </div>
            <div className="space-y-1.5">
              {match.team1Form.map((g) => (
                <Link
                  key={g.id}
                  href={`/match/${g.id}`}
                  className="flex items-center justify-between text-sm hover:bg-muted/50 rounded px-1 py-1 -mx-1 transition-colors"
                >
                  <span className="truncate flex-1 text-muted-foreground">{t("vs")} {g.opponentName}</span>
                  <span className="ml-2 font-semibold">{g.teamScore}-{g.opponentScore}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="heading-sm mb-3">{t("{n} Form", { n: match.team2.name })}</h2>
            <div className="mb-3 flex gap-1">
              {match.team2Form.map((g) => (
                <Link key={g.id} href={`/match/${g.id}`}>
                  <FormBadge result={g.result} lang={lang} />
                </Link>
              ))}
            </div>
            <div className="space-y-1.5">
              {match.team2Form.map((g) => (
                <Link
                  key={g.id}
                  href={`/match/${g.id}`}
                  className="flex items-center justify-between text-sm hover:bg-muted/50 rounded px-1 py-1 -mx-1 transition-colors"
                >
                  <span className="truncate flex-1 text-muted-foreground">{t("vs")} {g.opponentName}</span>
                  <span className="ml-2 font-semibold">{g.teamScore}-{g.opponentScore}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
