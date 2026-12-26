/** Headline numbers, each on its own card straight on the page (never inside another card): big number, short label, detail. */
export interface Stat { value: React.ReactNode; label: string; detail: React.ReactNode }

export function StatCards({ stats, className = "" }: { stats: Array<Stat | null | false | undefined>; className?: string }) {
  const shown = stats.filter((s): s is Stat => !!s);
  if (!shown.length) return null;
  const cols = shown.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : shown.length === 3 ? "md:grid-cols-3" : shown.length === 2 ? "sm:grid-cols-2" : "";
  return (
    <div className={`grid gap-4 ${cols} ${className}`}>
      {shown.map((s) => (
        <div key={s.label} className="surface flex min-w-0 flex-col gap-5 p-6">
          <span>
            <span className="stat-number block">{s.value}</span>
            <span className="lowbrow">{s.label}</span>
          </span>
          <span className="text-sm text-muted-foreground">{s.detail}</span>
        </div>
      ))}
    </div>
  );
}
