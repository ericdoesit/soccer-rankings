import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PairedBars, PointLine, RegressionChart } from "@/components/about/charts";
import { AGE_ORDER } from "@/lib/explore";
import type { AccuracyStats, LeagueAccuracy } from "@/lib/league-accuracy";
import { numberLocale, type T, type Locale } from "@/lib/i18n";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const TIER_ORDER = ["Pre-Elite", "F1", "F1/2", "F2", "F2/3", "F3", "F3/4", "F4", "Other"];
const weekend = (monday: string, lang: Locale = "en") =>
  new Date(Date.parse(monday) + 5 * 864e5).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", timeZone: "UTC" });

function StatsTable({ title, tip, rows, t }: { title: string; tip: string; rows: Array<[string, AccuracyStats]>; t: T }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-2 pr-2"><ColumnHeading label={title} tip={tip} /></th>
          <th className="py-2 px-2 text-right"><ColumnHeading label={t("Games")} tip={t(TIP.gamesGraded)} /></th>
          <th className="py-2 px-2 text-right"><ColumnHeading label={t("Favorite won")} tip={t(TIP.favoriteWon)} /></th>
          <th className="py-2 px-2 text-right hidden sm:table-cell"><ColumnHeading label={t("Draws")} tip={t(TIP.draws)} /></th>
          <th className="py-2 pl-2 text-right"><ColumnHeading label={t("Margin miss")} tip={t(TIP.marginMiss)} /></th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([k, s]) => (
          <tr key={k} className="border-b last:border-b-0 border-border/50">
            <td className="py-1.5 pr-2">{t(k)}</td>
            <td className="py-1.5 px-2 text-right tabular-nums text-muted-foreground">{s.n.toLocaleString()}</td>
            <td className="py-1.5 px-2 text-right tabular-nums font-medium">{pct(s.favWon)}</td>
            <td className="py-1.5 px-2 text-right tabular-nums text-muted-foreground hidden sm:table-cell">{pct(s.draws)}</td>
            <td className="py-1.5 pl-2 text-right tabular-nums text-muted-foreground">{s.mae.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PredictionAccuracy({ acc, leagueName, l }: { acc: LeagueAccuracy; leagueName: string; l: { t: T; lang: Locale } }) {
  const { t, lang } = l;
  const o = acc.overall;
  // weeks with a full slate (a stray midweek make-up week is too small to read)
  const weeks = Object.entries(acc.byWeek).filter(([, s]) => s.n >= 100).sort(([a], [b]) => a.localeCompare(b));
  // opening weeks lean on last season; the last two thirds of the season on this one
  const first = weeks[0]?.[1], later = weeks.slice(Math.max(1, Math.floor(weeks.length / 3)));
  const laterFav = later.length ? later.reduce((s, [, w]) => s + w.favWon * w.decided, 0) / later.reduce((s, [, w]) => s + w.decided, 0) : null;
  const tiers = Object.entries(acc.byTier).filter(([, s]) => s.n >= 100)
    .sort(([a], [b]) => (TIER_ORDER.indexOf(a) + 1 || 99) - (TIER_ORDER.indexOf(b) + 1 || 99));
  const ages = Object.entries(acc.byAge).sort(([a], [b]) => AGE_ORDER.indexOf(a) - AGE_ORDER.indexOf(b));
  const genders = Object.entries(acc.byGender).sort(([a], [b]) => a.localeCompare(b));
  const worstTier = [...tiers].sort(([, a], [, b]) => (b.expFavWon - b.favWon) - (a.expFavWon - a.favWon))[0];

  return (
    <Card className="mt-6" id="accuracy">
      <CardHeader>
        <CardTitle className="heading-sm">{t("How well the ratings predict {l} games", { l: leagueName })}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t("Every weekend this season was predicted using only games played before it, so the ratings never saw the results they are graded on. {a} of {b} completed games were predicted; the rest had a team with no earlier games. Updated {d}.", { a: acc.graded.toLocaleString(), b: acc.seasonGames.toLocaleString(), d: acc.generated })}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="insight-row">
          <div className="insight">
            <div className="i-num">{Math.round(o.favWon * 100)}%</div>
            <p>{t("of {n} games with a winner went to the higher-rated team", { n: o.decided.toLocaleString() })}</p>
          </div>
          {first && laterFav !== null && (
            <div className="insight">
              <div className="i-num">{Math.round(first.favWon * 100)}% → {Math.round(laterFav * 100)}%</div>
              <p>{t("favorite won on opening weekend, then from {d} on, as this season's games fill in the ratings", { d: weekend(later[0][0], lang) })}</p>
            </div>
          )}
          <div className="insight">
            <div className="i-num">{o.mae.toFixed(1)}</div>
            <p>{t("goals: the average miss on the final margin (predicted goal difference vs actual)")}</p>
          </div>
          <div className="insight">
            <div className="i-num">{Math.round(o.draws * 100)}%</div>
            <p>{t("of games were draws, which no favorite-pick can call")}</p>
          </div>
        </div>

        {weeks.length > 1 && (
          <div>
            <div className="chart-title">{t("Favorite won, by weekend")}</div>
            <PointLine
              domain={[0.6, 0.9]}
              points={weeks.map(([wk, s]) => ({
                label: weekend(wk, lang), v: s.favWon,
                tip: `${t("{n} games with a winner", { n: s.decided.toLocaleString() })}<br>${t("margin miss {g} goals", { g: s.mae.toFixed(1) })}`,
              }))}
            />
          </div>
        )}

        {acc.scatter && (
          <div>
            <div className="chart-title">{t("Predicted vs actual goal difference, every game")}</div>
            <RegressionChart
              cells={acc.scatter.cells} means={acc.scatter.means} slope={o.slope} intercept={o.intercept}
              xLabel={t("Predicted goal difference (rating gap)")} yLabel={t("Actual goal difference")}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {t("Each square counts games with that predicted and actual goal difference (home side first); darker means more games. The regression line is actual = {a} + {b} × predicted: a slope near 1 means a one-goal rating gap played out as about one goal on the field. The rating gap explains {p}% of the spread in results (R² {r}); the rest is the ordinary randomness of a single game.", { a: o.intercept.toFixed(2), b: o.slope.toFixed(2), p: Math.round(o.r2 * 100), r: o.r2.toFixed(2) })}
            </p>
          </div>
        )}

        {tiers.length > 1 && (
          <div>
            <div className="chart-title">{t("By flight: how often the favorite was expected to win, and did")}</div>
            <PairedBars
              max={1}
              series={[{ name: t("Expected"), c: "dim" }, { name: t("Actual"), c: "blue" }]}
              rows={tiers.map(([k, s]) => ({ label: k, a: s.expFavWon, b: s.favWon, tip: `${t("{n} games", { n: s.n.toLocaleString() })} · ${t("margin miss {g}", { g: s.mae.toFixed(1) })}` }))}
            />
            {worstTier && worstTier[1].expFavWon - worstTier[1].favWon > 0.03 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("The ratings are a little overconfident: favorites were expected to win {a} and won {b}, with the widest gap in {f} ({c} expected, {d} actual).", { a: pct(o.expFavWon), b: pct(o.favWon), f: worstTier[0], c: pct(worstTier[1].expFavWon), d: pct(worstTier[1].favWon) })}
              </p>
            )}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <StatsTable title={t("Age group")} tip={t(TIP.ageGroup)} rows={ages} t={t} />
          <div>
            <StatsTable title={t("Gender")} tip={t(TIP.gender)} rows={genders} t={t} />
            <p className="mt-3 text-xs text-muted-foreground">
              {t("Favorite won is among games with a winner. Margin miss is the average gap, in goals, between the predicted and actual goal difference. Ages and flights are the {l} divisions the games were played in.", { l: leagueName })}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
