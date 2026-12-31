import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { MascotMark } from "@/components/ball-mark";
import "./globals.css";
import { HeadingTips } from "@/components/heading-tips";
import { ScrollToTop } from "@/components/scroll-to-top";
import { TableSorter } from "@/components/table-sorter";
import { SiteNav } from "@/components/site-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageToggle } from "@/components/language-toggle";
import { LocaleProvider } from "@/components/locale-provider";
import { LOCALES, numberLocale, tFor } from "@/lib/i18n";
import { getLastUpdated } from "@/lib/data";

// Manrope served from the repo (variable font, latin, SIL OFL: fonts/Manrope-OFL.txt). next/font/google
// fetched it from Google at build time, and that fetch failed intermittently on Vercel, failing deploys.
const manrope = localFont({
  src: "./fonts/manrope-latin-wght.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-manrope",
});

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await tFor(params);
  return {
    title: t("Youth Soccer Rankings"),
    description: t("Rankings for competitive youth soccer teams in California."),
  };
}

/** both languages are built ahead (see src/proxy.ts) */
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, t } = await tFor(params);
  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${manrope.variable} h-full antialiased`}
    >
      <head>
        {/* dark mode before first paint: the saved choice, else the device setting (see ThemeToggle) */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(_){}` }} />
        {/* Switzer (Indian Type Foundry, free licence) for headings and big numbers */}
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <LocaleProvider lang={lang}>
        <header className="sticky top-0 z-50 bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
            <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label={t("Youth Soccer Rankings home")}>
              <MascotMark />
              <span className="heading-sm hidden xl:inline">{t("Youth Soccer Rankings")}</span>
            </Link>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <SiteNav />
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <ScrollToTop />
        <TableSorter />
        <HeadingTips />
        <footer className="mt-16 bg-footer text-footer-foreground">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-[var(--surface-line)] px-4 py-8">
            <div>
              <p className="heading-sm text-foreground">
                {t("Ranked by results.")} <span className="tail">{t("Never by votes.")}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t("Data updated {d}", { d: new Date(`${getLastUpdated()}T12:00:00Z`).toLocaleDateString(numberLocale(lang), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) })}</p>
            </div>
            <nav aria-label={t("Footer")} className="flex flex-wrap gap-2 text-sm">
              {[["/rankings", "Rankings"], ["/events", "Events"], ["/about", "How it works"]].map(([href, label]) => (
                <Link key={href} href={href} className="rounded-full bg-card px-3.5 py-1.5 shadow-[var(--surface-shadow)] transition-colors hover:text-foreground">
                  {t(label)}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
        </LocaleProvider>
      </body>
    </html>
  );
}
