import type { Side } from "@/lib/tournament-view";
import type { T } from "@/lib/i18n";

/** Homegrown or Academy, beside each team at events that mix the two */
export function SideTag({ side, t }: { side: Side | null | undefined; t: T }) {
  if (!side) return null;
  return (
    <span className={`shrink-0 rounded-sm border px-1 text-[11px] font-medium ${side === "HG" ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
      title={t(side === "HG" ? "Homegrown Division" : "Academy Division")}>{side}</span>
  );
}
