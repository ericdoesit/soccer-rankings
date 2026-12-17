import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPrediction, formatDates, type PredTeam, type PredMatch, type PredGroup, type KnockoutRow, type EventScore } from "@/lib/events";
import { PairedBars } from "@/components/about/charts";
import { chip } from "@/lib/ui-classes";
import { tFor, type T, type Locale } from "@/lib/i18n";

type L = { t: T; lang: Locale };

export async function generateMetadata({ params }: PageProps<"/[lang]/events/[id]">) {
  const { id } = await params;
  const { t } = await tFor(params);
  const p = getPrediction(Number(id));
  return { title: p ? `${t("{e} predictions", { e: p.event.name })} · Youth Soccer Rankings` : `${t("Event")} · Youth Soccer Rankings` };
}

const pct = (x: number | undefined) => `${Math.round(100 * (x ?? 0))}%`;

/** "Colorado Rush" + "Colorado Rush East U15G DPL" → "Colorado Rush East U15G DPL" */
function displayName(t: PredTeam) {
  const first = t.club.split(/\s+/)[0].toLowerCase();
  return t.team.toLowerCase().startsWith(first) ? t.team : `${t.club} ${t.team}`;
}

function TeamName({ t, l }: { t: PredTeam; l: L }) {
  const name = displayName(t);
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

function OutcomeBar({ m }: { m: PredMatch }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className="bg-primary" style={{ width: pct(m.win) }} />
      <div className="bg-muted-foreground/40" style={{ width: pct(m.draw) }} />
      <div className="bg-foreground/70" style={{ width: pct(m.loss) }} />
    </div>
  );
}

function MatchRow({ m: raw, l }: { m: PredMatch; l: L }) {
  const { t, lang } = l;
  // scheduled matches: home team on the left, as on the event schedule
  const m = raw.schedule && raw.schedule.home === raw.b.label
    ? { ...raw, a: raw.b, b: raw.a, win: raw.loss, loss: raw.win, margin: -raw.margin, result: raw.result && { a: raw.result.b, b: raw.result.a } } : raw;
  const fav = m.margin >= 0 ? m.a : m.b;
  const gap = Math.abs(m.margin);
  const r = m.result;
  const call = (["win", "draw", "loss"] as const).reduce((x, y) => (m[y] > m[x] ? y : x));
  const actual = r ? (r.a > r.b ? "win" : r.a === r.b ? "draw" : "loss") : null;
  return (
    <div className="py-2.5">
      {m.schedule && (
        <p className="text-[11px] text-muted-foreground mb-1">
          #{m.schedule.match}{m.schedule.round ? ` · ${m.schedule.round}` : ""} · {formatDates(m.schedule.date, null, lang)} {m.schedule.time} · {m.schedule.field.replace("Arizona Athletic Grounds - ", "")}
        </p>
      )}
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate">{m.a.club}</span>
        <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{pct(m.win)} · {pct(m.draw)} · {pct(m.loss)}</span>
        <span className="truncate text-right">{m.b.club}</span>
      </div>
      <div className="mt-1.5"><OutcomeBar m={m} /></div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {gap < 0.25 ? t("Even match") : t(gap >= 1.05 ? "{c} by {g} goals" : "{c} by {g} goal", { c: fav.club, g: gap.toFixed(1) })}
        {r && (
          <>
            {" · "}
            <span className="font-semibold text-foreground tabular-nums">{t("Final")} {r.a}–{r.b}</span>
            {" · "}
            <span className={actual === call ? "text-foreground" : undefined}>{actual === call ? t("✓ called it") : t("✗ missed")}</span>
          </>
        )}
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
    <Card className="mt-6">
      <CardContent className="space-y-6">
        <div>
          <h2 className="heading-sm">{t("How the Model Did")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("These predictions were made on {d}, before the event, and haven't been changed. Here they are checked against {n} results.", { d: formatDates(generatedAt.slice(0, 10), null, lang), n: s.games })}
          </p>
        </div>

        <div className="insight-row">
          <div className="insight">
            <div className="i-num">{pct1(s.correct, s.games)}</div>
            <p>{t("of games ended in the result we rated most likely (win, draw or loss): {a} of {b}. A random pick gets about a third.", { a: s.correct, b: s.games })}</p>
          </div>
          {s.favGames ? (
            <div className="insight">
              <div className="i-num">{pct1(s.favWon ?? 0, s.favGames)}</div>
              <p>{t("of games with a winner went to the team we favored; {n} more were draws", { n: s.draws ?? 0 })}</p>
            </div>
          ) : null}
          {s.rated && s.noData && s.noData.games > 0 && (
            <div className="insight">
              <div className="i-num">{pct1(s.rated.correct, s.rated.games)} <span className="text-muted-foreground text-xl">{t("vs")} {pct1(s.noData.correct, s.noData.games)}</span></div>
              <p>{t("right when both teams had a rating, against games with a “no data” team ({a} of {b} games)", { a: s.noData.games, b: s.games })}</p>
            </div>
          )}
          {big && big.games > 0 && (
            <div className="insight">
              <div className="i-num">{big.lost} <span className="text-muted-foreground text-xl">{t("of {n}", { n: big.games })}</span></div>
              <p>{t("strong favorites (70%+) lost")}{big.lostNoData ? t(", {n} of them in games with a team we had no data on", { n: big.lostNoData }) : ""}</p>
            </div>
          )}
        </div>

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
                          : favWon ? ` · ${t("✓ the favorite")}` : f.winnerRank ? ` · ${t("our #{n} pick ({p})", { n: f.winnerRank, p: pct(f.winnerChance ?? 0) })}` : ""}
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

        <div className="rounded-xl border border-border/60 bg-muted/40 p-4 text-sm">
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
  );
}

function GroupCard({ g, l }: { g: PredGroup; l: L }) {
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
              <TeamName t={tm} l={l} />
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{pct(tm.winGroup)}</span>
                <span className="text-muted-foreground"> · {(tm.expPoints ?? 0).toFixed(1)}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="divide-y divide-border/50 border-t border-border/50">
          {g.matches.map((m) => <MatchRow key={`${m.a.label}|${m.b.label}`} m={m} l={l} />)}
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

export default async function EventPage({ params }: PageProps<"/[lang]/events/[id]">) {
  const { id } = await params;
  const l = await tFor(params);
  const { t, lang } = l;
  const p = getPrediction(Number(id));
  if (!p) notFound();
  const e = p.event;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">&larr; {t("Upcoming events")}</Link>
      <h1 className="display mt-2">{e.name}</h1>
      <p className="mt-1 text-muted-foreground">
        {formatDates(e.start, e.end, lang)}{e.venue ? ` · ${e.venue}` : ""}{e.city ? ` · ${e.city}, ${e.state}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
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
            <span className="font-semibold text-foreground">{t("How these predictions work.")}</span>{" "}{t("Each match is predicted from the two teams' ratings: we look at how often teams with the same rating gap won, drew or lost in real games over the last 15 months. Each group is then played out 10,000 times to get every team's chance of finishing first.")}
          </p>
          <p>
            {t("Each bar shows the chance of a")}{" "}
            <span className="font-medium text-foreground">{t("left-team win")}</span>
            {t(", a draw and a right-team win.")}{" "}
            {t("{a} of {b} teams have a rating. Teams marked “no data” are treated as an average team in their age group.", { a: p.teams.rated, b: p.teams.total })}
          </p>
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
            {showcase.length > 0 && <h3 className="heading-sm mb-3">{t("Showcase Groups")}</h3>}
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
