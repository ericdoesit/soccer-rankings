"use client";

import { Fragment } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";
import { ABOUT_GROUPS } from "@/lib/about-pages";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** the menu's contents: also used inside the phone menu */
export function AboutItems({ className }: { className?: string }) {
  const t = useT();
  return (
    <>
      {ABOUT_GROUPS.map((g, i) => (
        <Fragment key={g.title}>
          {i > 0 && <DropdownMenuSeparator />}
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t(g.title)}</DropdownMenuLabel>
            {g.pages.map(([href, label]) => <DropdownMenuItem key={href} render={<Link href={href} />} className={className}>{t(label)}</DropdownMenuItem>)}
          </DropdownMenuGroup>
        </Fragment>
      ))}
    </>
  );
}

/** "About" dropdown in the site header. */
export function AboutMenu({ active = false, itemClass }: { active?: boolean; itemClass: (on: boolean) => string }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={`${itemClass(active)} group/am flex items-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
        {t("About")}
        <ChevronDownIcon className="size-3.5 transition-transform duration-200 group-data-[popup-open]/am:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-1.5 duration-200"><AboutItems /></DropdownMenuContent>
    </DropdownMenu>
  );
}
