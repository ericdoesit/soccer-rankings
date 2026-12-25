import { ColumnHeading } from "@/components/column-heading";
import { TIP } from "@/lib/heading-tips";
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
  const tiles = [
    { value: pct(o.right, o.n), label: t("most likely result"), detail: t("Games that ended the way we rated most likely: win, draw or loss. A guess gets about a third.") },
    { value: pct(o.favWon, o.decided), label: t("higher-rated team won"), detail: t("{n} games with a winner. We expected {p}.", { n: o.decided.toLocaleString(), p: pct(o.expFavWon, o.decided) }) },
    { value: o.mae.toFixed(1), label: t("goals off"), detail: t("The average miss on the final margin.") },
    { value: pct(o.draws, o.n), label: t("draws"), detail: t("{a} of {b} graded games.", { a: o.draws.toLocaleString(), b: o.n.toLocaleString() }) },
  ];
  return (
    <section className="mb-10 space-y-6" id="accuracy">
      {/* same layout as "What the ratings show" on the home page */}
      <h2 className="heading">{t("How the ratings did")} <span className="tail">{t("at this tournament.")}</span></h2>
      <p className="body-text border-b border-[var(--surface-line)] pb-8 text-muted-foreground">
        <span className="block md:w-3/4">
          {t("Every game was predicted with ratings built only from games played before {d}, so the ratings never saw these results. {a} of {b} games are graded; the other {c} had a team with no earlier games in our data.", { d: formatDates(a.ratingsBefore, null, lang), a: o.n.toLocaleString(), b: a.games.toLocaleString(), c: a.unrated.toLocaleString() })}
        </span>
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="surface flex flex-col gap-5 p-6">
            <span>
              <span className="stat-number block">{x.value}</span>
              <span className="lowbrow">{x.label}</span>
            </span>
            <span className="text-sm text-muted-foreground">{x.detail}</span>
          </div>
        ))}
      </div>

      {a.calibration.length > 1 && (
        <div className="surface p-6">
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

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* the table runs to the card's edges, like the standings below */}
        <div className="surface min-w-0 overflow-x-auto pt-2 pb-5">
          <AgeTable rows={ages} t={t} />
          {best && worst && best[0] !== worst[0] && (
            <p className="mt-3 px-4 text-xs text-muted-foreground sm:px-6">
              {t("Most predictable: {a} ({p} right). Least: {b} ({q}).", { a: best[0], p: pct(best[1].right, best[1].n), b: worst[0], q: pct(worst[1].right, worst[1].n) })}
            </p>
          )}
        </div>
        <div className="surface p-6">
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
    </section>
  );
}

function AgeTable({ rows, t }: { rows: Array<[string, EventAccStats]>; t: T }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-2 pr-2"><ColumnHeading label={t("Age group")} tip={t(TIP.ageGroup)} /></th>
          <th className="py-2 px-2 text-right"><ColumnHeading label={t("Games")} tip={t(TIP.gamesGraded)} /></th>
          <th className="py-2 px-2 text-right"><ColumnHeading label={t("Right")} tip={t(TIP.right)} /></th>
          <th className="py-2 px-2 text-right"><ColumnHeading label={t("Favorite won")} tip={t(TIP.favoriteWon)} /></th>
          <th className="py-2 pl-2 text-right hidden sm:table-cell"><ColumnHeading label={t("Margin miss")} tip={t(TIP.marginMiss)} /></th>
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
