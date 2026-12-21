"use client";

/** Home page: the events this visitor tracks (src/lib/follow-events.ts), soonest first, finished ones last. */
import Link from "next/link";
import { useT } from "@/components/locale-provider";
import { useTrackedEvents } from "@/lib/follow-events";
import { prettyEventName } from "@/lib/event-name";

export function FollowedEvents({ lang }: { lang: "en" | "es" }) {
  const t = useT();
  const list = useTrackedEvents();
  if (!list.length) return null;
  const today = new Date().toISOString().slice(0, 10);
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const over = (e: { start: string; end: string | null }) => (e.end ?? e.start) < today;
  const sorted = [...list].sort((a, b) => Number(over(a)) - Number(over(b)) || (over(a) ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
  return (
    <div className="mt-12">
      <h2 className="heading mb-6">{t("Your events")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((e) => (
          <Link key={e.id} href={`/events/${e.id}`} className="surface block p-5 hover:text-primary">
            <p className="break-words font-semibold leading-snug">{prettyEventName(e.name)}</p>
            <p className="mt-1 break-words text-xs leading-snug text-muted-foreground">
              {day(e.start)}{e.end && e.end !== e.start ? ` – ${day(e.end)}` : ""}{e.place ? ` · ${e.place}` : ""}
            </p>
            <p className="lowbrow mt-3">{over(e) ? t("Finished") : e.start <= today ? t("Happening now") : t("Not started")}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
