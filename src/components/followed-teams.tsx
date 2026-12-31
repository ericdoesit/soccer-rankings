"use client";

/** Home page: the teams this visitor follows (src/lib/follow.ts), with rank, last game and next game. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { StarIcon } from "lucide-react";
import { Arrow } from "@/components/marks";
import { useT } from "@/components/locale-provider";
import { reasonT } from "@/lib/reason-text";
import { useFollowed } from "@/lib/follow";
import { useTrackedEvents } from "@/lib/follow-events";
import { prettyEventName } from "@/lib/event-name";

interface Summary {
  id: number; name: string; club: string; ageGroup: string; gender: string; state: string;
  rating: number; rank: number | null; notRankedReason: string | null; games: number; record: string; rankChange: number | null;
  last: { matchId: number; date: string; opponent: string; us: number; them: number; result: "W" | "L" | "D"; event: string } | null;
  next: { date: string; opponent: string; win: number; draw: number; loss: number } | null;
}

export function FollowedTeams({ lang }: { lang: "en" | "es" }) {
  const t = useT();
  const ids = useFollowed();
  const tracksEvents = useTrackedEvents().length > 0;
  const key = ids.join(",");
  const [data, setData] = useState<{ key: string; teams: Summary[] } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    fetch(`/api/teams?ids=${key}`).then((r) => r.json()).then((teams: Summary[]) => { if (live) setData({ key, teams }); }).catch(() => {});
    return () => { live = false; };
  }, [key]);

  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const letter = (r: "W" | "L" | "D") => (lang === "es" ? { W: "G", L: "P", D: "E" }[r] : r);
  const G = (g: string) => (g === "Boys" ? t("Boys") : t("Girls"));

  if (!ids.length) {
    // a blank version of a followed team's card, so visitors see what following gets them
    const blank = "h-3 rounded-full bg-muted";
    return (
      <div>
        {/* tracked events have their own "Your events" heading below */}
        <h2 className="heading mb-6">{tracksEvents ? t("Your teams") : t("Your teams and events")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="surface flex flex-col gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 font-semibold leading-snug">
                <StarIcon className="size-4 shrink-0" aria-hidden />
                {t("Your team or event")}
              </p>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">
                {t("Tap Follow on a team's page or Follow event on an event's page, and it shows up here: a team with its rank, last result and next game, an event with its dates and status.")}
              </p>
            </div>
            {[t("Last"), t("Next")].map((label) => (
              <div key={label} className="border-t border-border/60 pt-4" aria-hidden>
                <div className="flex items-center gap-2">
                  <span className="lowbrow">{label}</span>
                  <span className={`${blank} w-2/3`} />
                </div>
                <div className={`${blank} mt-2 w-1/2`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  // keep the followed order (newest first)
  const teams = data?.key === key ? ids.map((id) => data.teams.find((x) => x.id === id)).filter((x): x is Summary => !!x) : null;

  return (
    <div>
      <h2 className="heading mb-6">{t("Your teams")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(teams ?? ids.map(() => null)).map((tm, i) => tm ? (
          <div key={tm.id} className="surface flex flex-col gap-4 p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
              <div className="min-w-0">
                <Link href={`/team/${tm.id}`} className="block break-words font-semibold leading-snug hover:text-primary">{tm.name}</Link>
                <p className="mt-1 break-words text-xs leading-snug text-muted-foreground">{tm.club} · {tm.ageGroup} {G(tm.gender)}</p>
              </div>
              {tm.rank !== null ? (
                <div className="text-right">
                  <p className="stat-number text-2xl leading-none">#{tm.rank}</p>
                  <p className="lowbrow mt-1.5 leading-none">
                    {t("California")}
                    {tm.rankChange ? <span className={tm.rankChange > 0 ? "text-green-600" : "text-red-500"}> <Arrow down={tm.rankChange < 0} label={t(tm.rankChange > 0 ? "up" : "down")} className="mr-0.5" />{Math.abs(tm.rankChange)}</span> : null}
                  </p>
                </div>
              ) : (
                <div className="max-w-[9rem] text-right">
                  <p className="text-lg font-semibold leading-none text-muted-foreground">{t("No rank yet")}</p>
                  <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{tm.notRankedReason ? reasonT(tm.notRankedReason, t) : t("not enough games")}</p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{t("Rating")} {tm.rating.toFixed(1)} · {tm.record}</p>
                </div>
              )}
            </div>
            {tm.last && (
              <Link href={`/match/${tm.last.matchId}`} className="block border-t border-border/60 pt-4 text-sm leading-snug hover:text-primary">
                <span className="lowbrow mr-2">{t("Last")}</span>
                <span className="font-semibold">{letter(tm.last.result)} {tm.last.us}–{tm.last.them}</span> {t("vs")} {tm.last.opponent}
                <span className="mt-1 block text-xs text-muted-foreground">{day(tm.last.date)} · {prettyEventName(tm.last.event)}</span>
              </Link>
            )}
            {tm.next && (
              <p className="border-t border-border/60 pt-4 text-sm leading-snug">
                <span className="lowbrow mr-2">{t("Next")}</span>
                {day(tm.next.date)} {t("vs")} {tm.next.opponent}
                <span className="mt-1 block text-xs text-muted-foreground">{t("{w} win · {d} draw · {l} loss", { w: pct(tm.next.win), d: pct(tm.next.draw), l: pct(tm.next.loss) })}</span>
              </p>
            )}
          </div>
        ) : <div key={i} className="surface h-36 animate-pulse" />)}
      </div>
    </div>
  );
}
