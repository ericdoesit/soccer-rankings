import Link from "next/link";
import { ABOUT_GROUPS } from "@/lib/about-pages";
import { chip } from "@/lib/ui-classes";
import type { T } from "@/lib/i18n";

/** the other pages in the same half of the About menu */
export function SectionLinks({ here, t }: { here: string; t: T }) {
  const group = ABOUT_GROUPS.find((g) => g.pages.some(([href]) => href === here));
  return (
    <nav aria-label={t(group?.title ?? "About")} className="flex flex-wrap gap-2">
      {group?.pages.map(([href, label]) => <Link key={href} href={href} aria-current={href === here ? "page" : undefined} className={chip(href === here)}>{t(label)}</Link>)}
    </nav>
  );
}
