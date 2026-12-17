import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PairedBars } from "@/components/about/charts";
import { AGE_ORDER } from "@/lib/explore";
import { formatDates } from "@/lib/events";
import type { EventAccStats, EventAccuracy } from "@/lib/event-accuracy";
import type { T, Locale } from "@/lib/i18n";

const pct = (c: number, n: number) => (n ? `${Math.round((100 * c) / n)}%` : "—");
const ageKey = (k: string) => (k[0] === "G" ? 100 : 0) + AGE_ORDER.indexOf(k.slice(1));

/** the chart's headline, from the numbers: favorites vs their predicted chance, across the bands */
function calTitle(c: EventAccuracy["calibration"]) {
  const n = c.reduce((s, b) => s + b.n, 0);
  const gap = c.reduce((s, b) => s + (b.won - b.expected) * b.n, 0) / (n || 1);
  if (Math.abs(gap) < 0.04) return "Favorites won about as often as predicted";
  return gap < 0 ? "Favorites won less often than predicted" : "Favorites won more often than predicted";
}

/** "How the ratings did": every game predicted with ratings from before the tournament started */
export function EventAccuracyPanel({ a, l }: { a: EventAccuracy; l: { t: T; lang: Locale } }) {
  const { t, lang } = l;
  const o = a.overall;
  const ages = Object.entries(a.byAge).filter(([, s]) => s.n >= 8).sort(([x], [y]) => ageKey(x) - ageKey(y));
  const best = [...ages].sort(([, x], [, y]) => y.right / y.n - x.right / x.n)[0];
  const worst = [...ages].sort(([, x], [, y]) => x.right / x.n - y.right / y.n)[0];
  return (
    <Card className="mb-6" id="accuracy">
      <CardHeader>
        <CardTitle className="heading-sm">{t("How the ratings did")}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t("Every game was predicted with ratings built only from games played before {d}, so the ratings never saw these results. {a} of {b} games are graded; the other {c} had a team with no earlier games in our data.", { d: formatDates(a.ratingsBefore, null, lang), a: o.n.toLocaleString(), b: a.games.toLocaleString(), c: a.unrated.toLocaleString() })}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="insight-row">
          <div className="insight">
            <div className="i-num">{pct(o.right, o.n)}</div>
            <p>{t("of games ended in the most likely result (win, draw or loss); three-way, so a guess gets about a third")}</p>
          </div>
          <div className="insight">
            <div className="i-num">{pct(o.favWon, o.decided)}</div>
            <p>{t("of {n} games with a winner went to the higher-rated team ({p} expected)", { n: o.decided.toLocaleString(), p: pct(o.expFavWon, o.decided) })}</p>
          </div>
          <div className="insight">
            <div className="i-num">{o.mae.toFixed(1)}</div>
            <p>{t("goals: the average miss on the final margin")}</p>
          </div>
          <div className="insight">
            <div className="i-num">{pct(o.draws, o.n)}</div>
            <p>{t("of games were draws")}</p>
          </div>
        </div>

        {a.calibration.length > 1 && (
          <div>
            <p className="chart-title">{t(calTitle(a.calibration))}</p>
            <PairedBars
              series={[{ name: t("Predicted win"), c: "dim" }, { name: t("Actually won"), c: "blue" }]}
              rows={a.calibration.map((b) => ({
                label: t("{p} favorite", { p: `${Math.round(b.from * 100)}–${Math.min(100, Math.round(b.from * 100) + 10)}%` }),
                a: b.expected, b: b.won, tip: t("{n} games with a winner", { n: b.n }),
              }))}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {t("Games with a winner, grouped by the favorite's predicted chance; both teams with 4+ earlier games.")}
            </p>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <AgeTable rows={ages} t={t} />
            {best && worst && best[0] !== worst[0] && (
              <p className="mt-3 text-xs text-muted-foreground">
                {t("Most predictable: {a} ({p} right). Least: {b} ({q}).", { a: best[0], p: pct(best[1].right, best[1].n), b: worst[0], q: pct(worst[1].right, worst[1].n) })}
              </p>
            )}
          </div>
          <div>
            <p className="chart-title">{t("Biggest upsets")}</p>
            {a.upsets.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("No 80%+ favorite lost.")}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {a.upsets.map((u, i) => (
                  <li key={i}>
                    <span className="font-semibold tabular-nums">{Math.round(u.chance * 100)}%</span>{" "}
                    <span className="text-muted-foreground">{t("favorite")}</span> {u.favorite}{" "}
                    <span className="text-muted-foreground">{t("lost {s} to", { s: u.score.split("–").reverse().join("–") })}</span> {u.underdog}
                  </li>
                ))}
              </ul>
            )}
            {a.totalUpsets > a.upsets.length && (
              <p className="mt-2 text-xs text-muted-foreground">{t("{n} favorites at 80%+ lost in all.", { n: a.totalUpsets })}</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AgeTable({ rows, t }: { rows: Array<[string, EventAccStats]>; t: T }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-2 pr-2">{t("Age group")}</th>
          <th className="py-2 px-2 text-right">{t("Games")}</th>
          <th className="py-2 px-2 text-right">{t("Right")}</th>
          <th className="py-2 px-2 text-right">{t("Favorite won")}</th>
          <th className="py-2 pl-2 text-right hidden sm:table-cell">{t("Margin miss")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([k, s]) => (
          <tr key={k} className="border-b last:border-b-0 border-border/50">
            <td className="py-1.5 pr-2">{k}</td>
            <td className="py-1.5 px-2 text-right tabular-nums text-muted-foreground">{s.n}</td>
            <td className="py-1.5 px-2 text-right tabular-nums font-medium">{pct(s.right, s.n)}</td>
            <td className="py-1.5 px-2 text-right tabular-nums">{pct(s.favWon, s.decided)}</td>
            <td className="py-1.5 pl-2 text-right tabular-nums text-muted-foreground hidden sm:table-cell">{s.mae.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
