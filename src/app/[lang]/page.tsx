import Link from "next/link";
import Image from "next/image";
import { getStats } from "@/lib/data";
import { getAllEventAccuracy } from "@/lib/event-accuracy";
import { formatDates } from "@/lib/events";
import { getPastEvents } from "@/lib/past-events";
import { AREAS } from "@/lib/explore";
import { chip } from "@/lib/ui-classes";
import { getHomeHighlights } from "@/lib/home-highlights";
import { getAboutCharts, SOCAL_LEAGUE_ORDER } from "@/lib/about-charts";
import { HomeRankings } from "@/components/rankings/home-rankings";
import { MatchupList } from "@/components/matchup-list";
import { getHighlights } from "@/lib/prediction-highlights";
import { FollowedTeams } from "@/components/followed-teams";
import { FollowedEvents } from "@/components/followed-events";
import { Parallax } from "@/components/parallax";
import { LeagueOverlap, PairedBars } from "@/components/about/charts";
import { ChevronRight } from "lucide-react";
import { tFor, numberLocale, type Locale } from "@/lib/i18n";
import { prettyEventName } from "@/lib/event-name";

const stateLabel = (code: string) => AREAS.find((a) => a.code === code)?.name ?? code;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const day = (d: string, lang: Locale = "en") => new Date(`${d}T12:00:00Z`).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * The illustration under the headline: swap it here. The file lives in public/art/.
 * The first screen crops it to fit; focus picks the part that stays.
 */
const HERO_ART = {
  src: "/art/hero_02.jpg",
  width: 2800,
  height: 1400,
  alt: "Editorial soccer illustration: a player in a sky-blue number 10 jersey dribbles the ball past a lunging defender in red, with a yellow-clad goalkeeper, teammates, and a referee in the stadium behind them.",
  title: "",
  workUrl: "",
  artist: "",
  artistUrl: "",
  note: "",
  /** which part stays in view when the first screen crops the art: across, and down (0 top, 1 bottom) */
  focusX: "50%",
  focusY: 0.55,
  /** optional pill and line over the bottom of the art; leave empty for none */
  label: "",
  line: "",
};

/** league logos shown on the Findings tile (public/pyramid) */
const LOGOS = [["mls-next", "MLS NEXT"], ["ecnl", "ECNL"], ["ea", "Elite Academy"], ["n1", "N1"], ["socal", "SoCal League"]];

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { t, lang } = await tFor(params);
  const n = (x: number) => x.toLocaleString(numberLocale(lang));
  const d = (x: string) => day(x, lang);
  // finished tournaments, newest first, each graded with ratings frozen before it began
  const pastByName = new Map(getPastEvents().map((e) => [e.name, e]));
  const recentResults = getAllEventAccuracy().filter((e) => e.games >= 20)
    .sort((x, y) => y.end.localeCompare(x.end) || y.games - x.games).slice(0, 8)
    .map((e) => { const p = pastByName.get(e.name); return { ...e, teams: p?.teams ?? 0, state: p?.state ? stateLabel(p.state) : null }; });
  const stats = getStats();
  const h = getHomeHighlights();
  const charts = getAboutCharts();
  const mls = h.proven.find((p) => p.program === "MLS NEXT");
  const best = h.proven[0];
  // three of the biggest games ahead, the closest ones first
  const ahead = getHighlights();
  const next = [...ahead.events.flatMap((e) => e.matchups), ...ahead.mls].sort((x, y) => Math.abs(x.win - x.loss) - Math.abs(y.win - y.loss)).slice(0, 3)
    .sort((x, y) => x.date.localeCompare(y.date));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* First screen: headline, illustration and number band fill the window below the 64px header
          (minus the page's 2rem top padding); the illustration takes whatever height is left. */}
      <div className="flex h-[calc(100svh-64px-2rem)] min-h-[520px] flex-col">
      {/* Hero: oversized headline, then a thin row (tagline · hairline · numbers) */}
      <section className="shrink-0 pt-2 pb-8 sm:pt-6 sm:pb-10">
        <h1 className="title-xl">
          {t("California youth soccer,")}
          <br />
          <span className="tail">{t("ranked by results.")}</span>
        </h1>
      </section>

      {/* Illustration, edge to edge, filling the rest of the first screen (cropped to fit, see HERO_ART.focusX/Y). */}
      <figure className="full-bleed relative min-h-[200px] flex-1">
        <Parallax ratio={HERO_ART.width / HERO_ART.height} x={HERO_ART.focusX} rest={HERO_ART.focusY}>
          <Image
            src={HERO_ART.src}
            alt={HERO_ART.alt}
            fill
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: `${HERO_ART.focusX} ${HERO_ART.focusY * 100}%` }}
            preload
          />
        </Parallax>
        {(HERO_ART.label || HERO_ART.line) && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" aria-hidden />
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-4 pb-6 text-center text-white sm:pb-10">
              {HERO_ART.label && <span className="rounded-full border border-white/80 px-3 py-0.5 text-[11px] font-medium uppercase tracking-[0.14em]">{HERO_ART.label}</span>}
              {HERO_ART.line && <p className="hidden max-w-md text-sm leading-relaxed sm:block">{HERO_ART.line}</p>}
            </div>
          </>
        )}
        {HERO_ART.title && HERO_ART.artist && (
          <figcaption className="absolute right-3 bottom-2 rounded bg-black/40 px-2 py-0.5 text-[12.5px] text-white/90 sm:right-5 sm:bottom-3">
            <a href={HERO_ART.workUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">{HERO_ART.title}</a>
            {" "}{t("by")}{" "}
            <a href={HERO_ART.artistUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">{HERO_ART.artist}</a>
            {HERO_ART.note ? `, ${HERO_ART.note}` : ""}
          </figcaption>
        )}
      </figure>

      {/* Running band of headline numbers */}
      <div className="full-bleed shrink-0 overflow-hidden bg-foreground py-3 text-background" aria-label={t("Site numbers")}>
        <div className="marquee flex w-max whitespace-nowrap text-lg font-medium tracking-tight sm:text-2xl">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex gap-8 pr-8" aria-hidden={copy === 1}>
              {[
                t("{n} teams in the rankings", { n: n(stats.rankedTeams) }),
                t("{n} games", { n: n(stats.scopeGames) }),
                h.tournaments ? t("{p} of tournament favorites won", { p: pct(h.tournaments.favWon / h.tournaments.decided) }) : null,
                t("{n} competitions", { n: n(charts.competitions) }),
                t("Ranked by results"),
              ].filter(Boolean).map((x) => (
                <span key={x} className="flex items-center gap-8">{x}<span aria-hidden>✱</span></span>
              ))}
            </div>
          ))}
        </div>
      </div>
      </div>
      <div className="mb-20" />

      {/* the visitor's followed teams (kept in their browser) */}
      <section className="mb-20">
        <FollowedTeams lang={lang} />
        <FollowedEvents lang={lang} />
      </section>

      {/* Real-world results */}
      <section className="mb-20 space-y-6">
        <h2 className="heading">{t("What the ratings show")} <span className="tail">{t("in real games.")}</span></h2>

        {/* How the score works: read this before the numbers. Plain text, no container. */}
        <div className="border-b border-[var(--surface-line)] pb-8">
          <p className="lowbrow mb-2">{t("How the rating works")}</p>
          <p className="heading-sm">
            {t("Ratings are goals.")} <span className="tail">{t("Subtract one from the other.")}</span>
          </p>
          <p className="body-text mt-3 text-muted-foreground md:w-3/4">
            {t("Each team's rating is measured in goals. If Team A has a rating of 2.4 and Team B has a rating of 0.8, expect Team A to win by about 1.6 goals. Ratings come from the Enhanced Massey Rating System: every game result counts, with a 6-goal margin cap, recent games weighted more heavily, and last season's games at a quarter of their weight, since rosters change each August.")}
          </p>
        </div>

        {/* headline numbers, styled like the tiles below: big number, small label, then the detail */}
        <div className="grid gap-4 md:grid-cols-3">
          {h.tournaments && (
            <div className="surface flex flex-col justify-between gap-5 p-6">
              <span>
                <span className="stat-number block">{pct(h.tournaments.favWon / h.tournaments.decided)}</span>
                <span className="lowbrow">{t("higher-rated team won")}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                {t("{n} games with a winner at {e} tournaments ({from} – {to}), predicted with ratings frozen before each one began.", { n: n(h.tournaments.decided), e: h.tournaments.events, from: d(h.tournaments.from), to: d(h.tournaments.to) })}
              </span>
            </div>
          )}
          {h.overlap && (
            <div className="surface flex flex-col justify-between gap-5 p-6">
              <span>
                <span className="stat-number block">{pct(h.overlap.share)}</span>
                <span className="lowbrow">{t("match MLS NEXT Homegrown")}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                {t("Share of Southern California's U15 boys N1 and Elite Academy teams rated at or above the typical MLS NEXT Homegrown team.")}
              </span>
            </div>
          )}
          {mls && best && best.program !== "MLS NEXT" && (
            <div className="surface flex flex-col justify-between gap-5 p-6">
              <span>
                <span className="stat-number block">{t("{a} of {b}", { a: mls.proven, b: mls.teams })}</span>
                <span className="lowbrow">{t("MLS NEXT teams proven")}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                {t("Southern California U16 MLS NEXT boys teams are tested against other leagues, against {a} of {b} in {program}. Top leagues rarely play outside themselves.", { a: best.proven, b: best.teams, program: best.program })}
              </span>
            </div>
          )}
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-[1fr_1.6fr]">
          {h.calibration.length > 0 && (
            <div className="surface flex flex-col p-6">
              <p className="eyebrow mb-1">{t("Predictions, checked")}</p>
              <h3 className="heading-sm mb-4">{t("When we gave the favorite a chance,")}<br />{t("how often it won")}</h3>
              <div className="flex flex-1 flex-col justify-center">
                <PairedBars
                  series={[{ name: t("Predicted win"), c: "dim" }, { name: t("Actually won"), c: "blue" }]}
                  rows={h.calibration.map((b) => ({ label: t("{p} favorite", { p: b.label }), a: b.expected, b: b.won, tip: t("{n} games with a winner", { n: n(b.n) }) }))}
                />
              </div>
              <p className="pt-6 text-xs leading-relaxed text-muted-foreground">
                {t("Every game at {e} recent tournaments, predicted with ratings built only from games played before the event; games with a winner, both teams with 4+ earlier games. Each tournament's own results are on its page under Events.", { e: h.tournaments?.events ?? "" })}
              </p>
            </div>
          )}
          <div className="surface flex flex-col p-6">
            <p className="eyebrow mb-3">{t("Leagues overlap: the best teams in a lower league beat typical teams a tier up")}</p>
            <LeagueOverlap
              groups={charts.socal}
              order={SOCAL_LEAGUE_ORDER.filter((l) => !/^SoCal F[2-4]$/.test(l))}
              collapseNotes
              extraNotes={
                <p key="extra" className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t("Southern California teams by the league they played most this season. That's why we rate teams, not leagues.")}{" "}
                  <Link href="/findings" className="font-medium text-foreground underline underline-offset-2">{t("Read the findings")}</Link>
                </p>
              }
            />
          </div>
        </div>

        {/* What else the site does */}
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/findings" className="surface group flex flex-col justify-between gap-5 p-6">
            <div className="flex items-center justify-between gap-2">
              {LOGOS.map(([file, name]) => (
                <Image key={file} src={`/pyramid/${file}.png`} alt={name} width={96} height={96} className="h-14 w-auto min-w-0 max-w-[18%] object-contain" />
              ))}
            </div>
            <span>
              <span className="heading-sm block">{t("Findings")}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{t("How MLS NEXT, ECNL, Elite Academy, N1 and the SoCal League really compare.")}</span>
            </span>
          </Link>
          <Link href="/socal" className="surface group flex flex-col justify-between gap-5 p-6">
            <span>
              <span className="stat-number block">{n(h.casTeams)}</span>
              <span className="lowbrow">{t("teams in the rankings")}</span>
            </span>
            <span>
              <span className="heading-sm block">{t("Southern California")}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{t("Every Cal South club with its strength and where it plays, on a map.")}</span>
            </span>
          </Link>
          <Link href="/events" className="surface group flex flex-col justify-between gap-5 p-6">
            <span>
              <span className="stat-number block">{n(charts.competitions)}</span>
              <span className="lowbrow">{t("competitions in the ratings")}</span>
            </span>
            <span>
              <span className="heading-sm block">{t("Events")}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{t("Predictions for upcoming tournaments, and results from the ones that have finished.")}</span>
            </span>
          </Link>
        </div>
      </section>

      {/* The rankings, opened on one concrete view */}
      <section className="mb-20 border-t border-[var(--surface-line)] pt-10 sm:pt-12">
        <p className="eyebrow mb-5">{t("Change any filter to see where a team stands")}</p>
        <HomeRankings />
      </section>

      {/* The biggest games ahead, with our chances; nothing out of season */}
      {next.length > 0 && (
        <section className="mb-20 border-t border-[var(--surface-line)] pt-10 sm:pt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 className="heading">{t("Coming up")} <span className="tail">{t("and who we think will win.")}</span></h2>
            <Link href="/predictions" className={chip(false)}>{t("All predictions")}</Link>
          </div>
          <MatchupList games={next} t={t} lang={lang} />
        </section>
      )}

      {/* Recent Results: finished tournaments and how the ratings called them */}
      <section className="border-t border-[var(--surface-line)] pt-10 sm:pt-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 className="heading">{t("Recent results")} <span className="tail">{t("called before kickoff.")}</span></h2>
          <div className="flex gap-2">
            <Link href="/events?view=past" className={chip(false)}>{t("All past results")}</Link>
            <Link href="/events" className={chip(false)}>{t("Upcoming events")}</Link>
          </div>
        </div>
        <div className="surface overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,2.4fr)_30px] gap-6 border-b border-[var(--surface-line)] px-6 py-3 lg:grid">
            <span className="lowbrow">{t("Tournament")}</span>
            <span className="lowbrow">{t("Size")}</span>
            <span className="lowbrow">{t("Favorite won")}</span>
            <span className="lowbrow">{t("Biggest upset")}</span>
            <span />
          </div>
          <ul>
            {recentResults.map((e, i) => {
              const up = e.upsets[0];
              const [fg, ug] = up ? up.score.split("–") : [];
              return (
                <li key={e.name} className={i ? "border-t border-[var(--surface-line)]" : ""}>
                  <Link
                    href={`/tournament/${encodeURIComponent(e.name)}`}
                    className="group grid gap-x-6 gap-y-2 px-6 py-4 transition-colors duration-300 hover:bg-muted/50 hover:duration-150 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,2.4fr)_30px] lg:items-center"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{prettyEventName(e.name)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDates(e.start, e.end, lang)}{e.state ? ` · ${e.state}` : ""}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground lg:text-sm">
                      {t("{n} games", { n: n(e.games) })}{e.teams ? <span className="lg:block"><span className="lg:hidden"> · </span>{t("{n} teams", { n: n(e.teams) })}</span> : null}
                    </span>
                    <span className="text-sm">
                      {e.overall.decided > 0 ? (
                        <>
                          <span className="font-semibold tabular-nums">{pct(e.overall.favWon / e.overall.decided)}</span>
                          <span className="text-xs text-muted-foreground"> {t("of {n} · expected {p}", { n: n(e.overall.decided), p: pct(e.overall.expFavWon / e.overall.decided) })}</span>
                        </>
                      ) : <span className="text-muted-foreground">—</span>}
                    </span>
                    <span className="min-w-0 text-xs leading-relaxed text-muted-foreground">
                      {up ? (
                        <>
                          <span className="text-foreground">{up.underdog}</span> {t("beat")} {up.favorite} {ug}–{fg}
                          {" "}({t("{p} chance", { p: pct(1 - up.chance) })}){e.totalUpsets > 1 ? ` · ${t("{n} upsets in all", { n: e.totalUpsets })}` : ""}
                        </>
                      ) : t("No big upsets")}
                    </span>
                    <span className="row-arrow hidden lg:inline-grid" aria-hidden><ChevronRight strokeWidth={2} /></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Every game predicted with ratings built only from games before the tournament began. Expected: how often the favorites should have won, from their predicted chances. Upsets: the favorite had at least an 80% chance of winning, both teams had 4+ earlier games, and the favorite lost.")}
        </p>
      </section>
    </div>
  );
}
