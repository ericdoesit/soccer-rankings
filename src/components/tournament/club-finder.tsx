"use client";

/** The first thing on a large event's page: type a club, or pick it from the list (California first) */
import Link from "next/link";
import { useMemo, useState } from "react";
import { useT } from "@/components/locale-provider";

export interface FinderClub { key: string; name: string; state: string | null; teams: number; ages: string }
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function ClubFinder({ base, sections }: { base: string; sections: Array<{ title: string; clubs: FinderClub[] }> }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const q = norm(query);
  const shown = useMemo(() => sections
    .map((s) => ({ ...s, clubs: q ? s.clubs.filter((c) => norm(c.name).includes(q)) : s.clubs }))
    .filter((s) => s.clubs.length), [sections, q]);
  return (
    <div>
      <label htmlFor="club-finder" className="heading mb-4 block">{t("Find your club")}</label>
      <input
        id="club-finder" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off"
        placeholder={t("Club name")}
        className="h-12 w-full rounded-full border border-border bg-background px-5 text-base outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-foreground/40 sm:max-w-md"
      />
      {shown.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="lowbrow mb-3">{t(s.title)} · {s.clubs.length}</h2>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {s.clubs.map((c) => (
              <li key={c.key} className="border-b border-border/50">
                <Link prefetch={false} href={`${base}?club=${encodeURIComponent(c.key)}`} className="flex items-baseline justify-between gap-3 px-2 py-2.5 hover:bg-muted/50">
                  <span className="min-w-0 truncate text-sm font-medium">{c.name}{c.state && c.state !== "CA" && <span className="ml-2 text-xs font-normal text-muted-foreground">{c.state}</span>}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{c.teams === 1 ? t("1 team") : t("{n} teams", { n: c.teams })} · {c.ages}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!shown.length && <p className="mt-8 text-sm text-muted-foreground">{t("No club here matches “{q}”.", { q: query })}</p>}
    </div>
  );
}
