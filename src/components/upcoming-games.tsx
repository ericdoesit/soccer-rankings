import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MlsPick } from "@/lib/mlsnext";
import { prettyEventName } from "@/lib/event-name";

/** Upcoming games with our chances; renders nothing when there are none (out of season). */
export function UpcomingGames({ games, title, t, lang }: {
  games: MlsPick[];
  title: string;
  t: (s: string, v?: Record<string, string | number>) => string;
  lang: "en" | "es";
}) {
  if (!games.length) return null;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return (
    <Card className="mb-6">
      <CardHeader><CardTitle className="heading-sm">{title}</CardTitle></CardHeader>
      <CardContent className="divide-y divide-border/50 p-0 px-6">
        {games.map((g) => (
          <div key={g.matchId} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 text-sm">
            <span className="w-28 shrink-0 text-xs tabular-nums text-muted-foreground">{day(g.date)}</span>
            <span className="min-w-[12rem] flex-1">{g.home} <span className="text-muted-foreground">{t("vs")}</span> {g.away}</span>
            {(g.time || g.location) && <span className="basis-full pl-32 text-xs text-muted-foreground">{[g.time, g.location, g.division && g.event ? `${prettyEventName(g.event)} · ${g.division}` : g.event && prettyEventName(g.event)].filter(Boolean).join(" · ")}</span>}
            {!g.noData && <span className="text-xs tabular-nums text-muted-foreground">{t("{w} win · {d} draw · {l} loss", { w: pct(g.win), d: pct(g.draw), l: pct(g.loss) })}</span>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
