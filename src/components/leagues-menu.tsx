"use client";

import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Local leagues with their own page. */
export const LEAGUE_PAGES: Array<[href: string, label: string]> = [
  ["/league/socal-soccer-league#rankings", "SoCal Soccer League"],
  ["/league/n1-west-3-socal", "SoCal N1"],
  ["/league/norcal-premier#rankings", "NorCal Premier"],
  ["/league/coast-soccer-league#rankings", "Coast Soccer League (CSL)"],
];

const program = (p: string) => `/rankings?program=${encodeURIComponent(p)}`;
/**
 * Leagues with a rankings list. Most open the Rankings page's "League" filter; the two MLS NEXT divisions
 * open their own page: national rankings, and the season's table and games.
 */
export const RANKED_LEAGUES: Array<[href: string, label: string]> = [
  [program("MLS NEXT"), "MLS NEXT"],
  ["/mls-next?division=homegrown", "MLS NEXT Homegrown"],
  ["/mls-next?division=academy", "MLS NEXT Academy"],
  [program("ECNL"), "ECNL"],
  [program("ECNL RL"), "ECNL RL"],
  [program("Pre-ECNL"), "Pre-ECNL"],
  [program("GA"), "Girls Academy"],
  [program("GA Aspire"), "GA Aspire"],
  [program("DPL"), "DPL"],
  [program("EA"), "Elite Academy"],
  [program("EA2"), "Elite Academy 2"],
  [program("USL Academy"), "USL Academy"],
  [program("N1"), "National 1 (N1)"],
  [program("NPL"), "NPL"],
];

/** "Leagues" dropdown in the site header. */
export function LeaguesMenu({ active = false, itemClass }: { active?: boolean; itemClass: (on: boolean) => string }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={`${itemClass(active)} group/lm flex items-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
        {t("Leagues")}
        <ChevronDownIcon className="size-3.5 transition-transform duration-200 group-data-[popup-open]/lm:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} className="w-60 rounded-2xl p-1.5 duration-200">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("Rankings by league")}</DropdownMenuLabel>
          {RANKED_LEAGUES.map(([href, label]) => <DropdownMenuItem key={href} render={<Link href={href} />}>{label}</DropdownMenuItem>)}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("Local league rankings")}</DropdownMenuLabel>
          {LEAGUE_PAGES.map(([href, label]) => <DropdownMenuItem key={href} render={<Link href={href} />}>{label}</DropdownMenuItem>)}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
