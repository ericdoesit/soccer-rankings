"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDownIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";
import { AboutItems, AboutMenu } from "@/components/about-menu";
import { LEAGUE_PAGES, LeaguesMenu, RANKED_LEAGUES } from "@/components/leagues-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Header links in one pill group; the section you're in is filled. */
const LINKS: Array<[href: string, label: string, match: RegExp]> = [
  // state and club pages (reached from rankings, About and the map) sit under Rankings
  ["/rankings", "Rankings", /^\/(rankings|team|states?|club)\b/],
  ["/predictions", "Predictions", /^\/predictions\b/],
  ["/events", "Events", /^\/(events|tournament|match)\b/],
  ["/socal", "Southern CA", /^\/(socal|map)\b/],
  ["/tools/flight-planner", "Flight Planner", /^\/tools\b/],
];
const LEAGUES_RE = /^\/(league|mls-next)\b/;
const ABOUT_RE = /^\/(about|findings)\b/;

const item = (on: boolean) =>
  `whitespace-nowrap rounded-full px-3.5 py-2 transition-colors duration-500 ease-out ${
    on ? "bg-foreground text-background" : "text-foreground hover:bg-muted data-[popup-open]:bg-muted"
  }`;

export function SiteNav() {
  const t = useT();
  // pages built ahead see their internal address (/en/findings), the browser the public one (/findings): compare the public
  // one, or the two renders differ, React redraws the page and dark mode is lost
  const path = (usePathname() ?? "/").replace(/^\/(en|es)(?=\/|$)/, "") || "/";
  const on = (re: RegExp) => re.test(path);
  const [rankings, predictions, ...rest] = LINKS;
  const current = t(LEAGUES_RE.test(path) ? "Leagues" : ABOUT_RE.test(path) ? "About" : (LINKS.find(([, , re]) => re.test(path))?.[1] ?? "Menu"));
  return (
    <>
      {/* phones: every section in one menu, labelled with the section you're in */}
      <nav aria-label={t("Main")} className="md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger className="group/mm flex h-11 items-center gap-1.5 rounded-full bg-card px-4 text-[13px] font-medium shadow-[var(--surface-shadow)] outline-none focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-muted">
            {current}
            <ChevronDownIcon className="size-3.5 transition-transform duration-200 group-data-[popup-open]/mm:rotate-180" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="max-h-[75vh] w-64 rounded-2xl p-1.5 duration-200">
            <DropdownMenuGroup>
              {LINKS.map(([href, label, re]) => (
                <DropdownMenuItem key={href} render={<Link href={href} />} className={`py-2.5 ${on(re) ? "font-semibold" : ""}`}>
                  {t(label)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("Rankings by league")}</DropdownMenuLabel>
              {RANKED_LEAGUES.map(([href, label]) => (
                <DropdownMenuItem key={href} render={<Link href={href} />} className="py-2">{label}</DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("Local league rankings")}</DropdownMenuLabel>
              {LEAGUE_PAGES.map(([href, label]) => (
                <DropdownMenuItem key={href} render={<Link href={href} />} className="py-2">{label}</DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <AboutItems className="py-2" />
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      {/* tablet and up: the pill bar. The padding (cancelled by negative margins) gives the
          pill's soft shadow room inside the scroll container, which would otherwise clip it */}
      <nav aria-label={t("Main")} className="pointer-events-none -mx-8 -my-8 hidden min-w-0 overflow-x-auto px-8 py-8 [scrollbar-width:none] md:block">
        <div className="pointer-events-auto flex w-max items-center gap-0.5 rounded-full bg-card p-1.5 text-[13px] font-medium shadow-[var(--surface-shadow)]">
          <Link href={rankings[0]} className={item(on(rankings[2]))}>{t(rankings[1])}</Link>
          <Link href={predictions[0]} className={item(on(predictions[2]))}>{t(predictions[1])}</Link>
          <LeaguesMenu active={LEAGUES_RE.test(path)} itemClass={item} />
          {rest.map(([href, label, re]) => <Link key={href} href={href} className={item(on(re))}>{t(label)}</Link>)}
          <AboutMenu active={ABOUT_RE.test(path)} itemClass={item} />
        </div>
      </nav>
    </>
  );
}
