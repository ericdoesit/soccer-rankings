"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { useT } from "@/components/locale-provider";
import { DEFAULT_FILTERS, PROGRAMS, RankingsExplorer, type RankingsFilters } from "@/components/rankings/rankings-explorer";

/** Applies ?program=… (the header's Leagues menu) and ?proven=1 (old /proven links) from the URL.
 *  Reads the URL in its own Suspense boundary so the rest of the page still prerenders. */
function FiltersFromUrl({ onChange }: { onChange: (p: Partial<RankingsFilters>) => void }) {
  const q = useSearchParams();
  const program = q.get("program"), proven = q.get("proven") === "1";
  useEffect(() => {
    onChange({ program: program && PROGRAMS.includes(program) ? program : "All", proven });
  }, [program, proven, onChange]);
  return null;
}

export default function RankingsPage() {
  const t = useT();
  const [filters, setFilters] = useState<RankingsFilters>(DEFAULT_FILTERS);
  const [fromUrl] = useState(() => (p: Partial<RankingsFilters>) => setFilters((f) => ({ ...f, ...p })));

  return (
    <div className={PAGE_WRAP}>
      <Suspense fallback={null}><FiltersFromUrl onChange={fromUrl} /></Suspense>
      <PageHeader
        title={t("Rankings")}
        tail={t("by age and gender.")}
        intro={<>{t("California teams on one scale, from every game we can find. Pick an age group and gender, then filter by league, or keep only teams proven against other leagues.")}</>}
        more={<>
          <p>
            {t("This project started as a way to rank youth teams and see where the best ones play. Building it exposed a flaw in the system: youth leagues are siloed and rarely play each other, the same way MLS sits apart from the rest of the US game at the top.")}{" "}
            <Link href="/findings" className="font-medium text-foreground underline underline-offset-4">{t("Read the findings")}</Link>.
          </p>
          <p>
            {t("Rankings cover California first. Teams from nearby states that play here are ranked in their own state's list: pick a state in the menu.")}{" "}
            {t("Western states puts all of them in one list.")}{" "}
            <Link href="/mls-next" className="font-medium text-foreground underline underline-offset-4">{t("See the national MLS NEXT rankings")}</Link>.{" "}
            {t("A team is listed when it has enough games in the last 15 months (at least four in elite leagues, N1, State Cups and championships, eight otherwise), one of them this season (from January 1 for U15 and older), and a schedule above the weakest 20% of its age group. Any league counts: elite leagues, N1, SoCal, NorCal Premier, Coast and local tournaments. Teams from other states that came to California in the last 15 months are shown at their rating, with their state in place of a rank. Every game still counts toward the ratings, wherever it was played.")}
          </p>
        </>}
      />

      <RankingsExplorer filters={filters} setFilters={setFilters} />
    </div>
  );
}
