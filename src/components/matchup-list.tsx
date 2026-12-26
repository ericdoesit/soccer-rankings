import Link from "next/link";
import type { Matchup } from "@/lib/prediction-highlights";
import { formatDates } from "@/lib/events";
import type { T, Locale } from "@/lib/i18n";

const pct = (x: number) => `${Math.round(100 * x)}%`;

/** games ahead with each side's chance: the Predictions page and the home page */
export function MatchupList({ games, t, lang }: { games: Matchup[]; t: T; lang: Locale }) {
  const side = (s: Matchup["home"], p: number, top: boolean) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className={`min-w-0 text-sm ${top ? "font-medium" : "text-muted-foreground"}`}>
        <Link prefetch={false} href={`/team/${s.id}`} className="hover:text-primary">{s.name}</Link> <span className="text-xs font-normal text-muted-foreground tabular-nums">{s.rank}</span>
      </span>
      <span className={`shrink-0 text-sm tabular-nums ${top ? "font-semibold" : "text-muted-foreground"}`}>{pct(p)}</span>
    </div>
  );
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {games.map((m) => (
        <li key={`${m.label}-${m.id}`} className="surface flex min-w-0 flex-col gap-2 p-5">
          <p className="mb-1 text-xs text-muted-foreground">{formatDates(m.date, null, lang)} · {m.label.replace(/^(Boys|Girls)\b/, (x) => t(x))}</p>
          {side(m.home, m.win, m.win >= m.loss)}
          {side(m.away, m.loss, m.loss > m.win)}
          <div className="mt-auto pt-2">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="bg-primary" style={{ width: pct(m.win) }} />
              <div className="bg-muted-foreground/40" style={{ width: pct(m.draw) }} />
              <div className="bg-foreground/70" style={{ width: pct(m.loss) }} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{t("Draw {p}", { p: pct(m.draw) })}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
