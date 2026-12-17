"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "@/components/locale-provider";
import { RankingsExplorer, type RankingsFilters } from "@/components/rankings/rankings-explorer";

/** The home page opens on one concrete view, so visitors see right away what they can filter. */
export const HOME_VIEW: RankingsFilters = { region: "CAS", ageGroup: "U16", gender: "Boys", program: "MLS NEXT", proven: false };

export function HomeRankings() {
  const t = useT();
  const [filters, setFilters] = useState<RankingsFilters>(HOME_VIEW);
  return (
    <RankingsExplorer
      filters={filters}
      setFilters={setFilters}
      pageSize={25}
      showLeagueStrength={false}
      footer={
        <Link
          href="/rankings"
          className="group/va inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium text-foreground transition-colors duration-300 ease-out hover:bg-muted hover:duration-150"
        >
          {t("All rankings")} <ChevronRight className="size-3.5 transition-transform duration-200 group-hover/va:translate-x-0.5" strokeWidth={2} aria-hidden />
        </Link>
      }
    />
  );
}
