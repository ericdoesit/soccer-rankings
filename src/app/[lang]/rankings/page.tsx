"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageHeader, PAGE_WRAP } from "@/components/page-header";
import { useT } from "@/components/locale-provider";
import { DEFAULT_FILTERS, PROGRAMS, REGIONS, RankingsExplorer, type RankingsFilters } from "@/components/rankings/rankings-explorer";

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
  const [coverage, setCoverage] = useState<{ states: Record<string, number> } | null>(null);
  useEffect(() => {
    fetch("/api/rankings?coverage=1").then((r) => r.json()).then(setCoverage).catch(() => {});
  }, []);
  const coveredNames = coverage ? REGIONS.filter((r) => !r.value.startsWith("Region") && r.value !== "National" && (coverage.states[r.value] ?? 0) > 0).map((r) => t(r.label)) : [];
  const [fromUrl] = useState(() => (p: Partial<RankingsFilters>) => setFilters((f) => ({ ...f, ...p })));

  return (
    <div className={PAGE_WRAP}>
      <Suspense fallback={null}><FiltersFromUrl onChange={fromUrl} /></Suspense>
      <PageHeader
        title={t("Rankings")}
        tail={t("by age and gender.")}
        intro={<>{t("Every listed team in the Western US on one scale, from every game we can find. Filter by region, age, gender, league or event, or keep only teams proven against other leagues.")}</>}
        more={<>
          <p>
            {t("This project started as a way to rank youth teams and see where the best ones play. Building it exposed a flaw in the system: youth leagues are siloed and rarely play each other, the same way MLS sits apart from the rest of the US game at the top.")}{" "}
            <Link href="/findings" className="font-medium text-foreground underline underline-offset-4">{t("Read the findings")}</Link>.
          </p>
          <p>
            {t("Rankings cover the Western US")}{coveredNames.length ? <> ({coveredNames.join(", ")})</> : null}.{" "}
            {t("A team is listed when it plays in tracked competitions (elite leagues, State Cups, championships and major showcases) and has enough recent games. Teams from other states, and teams that only play local leagues, aren't listed, but their games against ranked teams still count.")}
          </p>
          <p>
            {t("For every Southern California team and club, including the SoCal League and Coast, see the")}{" "}
            <Link href="/socal" className="font-medium text-foreground underline underline-offset-4">{t("Southern California rankings and club map")}</Link>.
          </p>
        </>}
      />

      <RankingsExplorer filters={filters} setFilters={setFilters} />
    </div>
  );
}
