"use client";

import { BellIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";
import { toggleTrackEvent, useTrackedEvents, type TrackedEvent } from "@/lib/follow-events";

/** Event page: track / untrack; tracked events show on the home page */
export function TrackEventButton({ event }: { event: TrackedEvent }) {
  const t = useT();
  const on = useTrackedEvents().some((x) => x.id === event.id);
  return (
    <button
      type="button"
      onClick={() => toggleTrackEvent(event)}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
        on ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground hover:bg-muted"
      }`}
    >
      <BellIcon className="size-4" fill={on ? "currentColor" : "none"} aria-hidden />
      {on ? t("Following") : t("Follow event")}
    </button>
  );
}
