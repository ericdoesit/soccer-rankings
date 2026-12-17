import { Tx } from "@/components/locale-provider";

/**
 * The header every main page shares, so they read the same way:
 *   title (with a faded tail) → one short intro → optional "More about this page" fold → the page's controls.
 * Pages sit in PAGE_WRAP (max-w-7xl) so content widths match across the site.
 */
export const PAGE_WRAP = "mx-auto max-w-7xl px-4 py-8";

export function PageHeader({ title, tail, intro, more, children }: {
  title: React.ReactNode;
  /** the faded second half of the title */
  tail?: React.ReactNode;
  /** one or two sentences: what the page is for */
  intro?: React.ReactNode;
  /** longer background, folded away behind "More about this page" */
  more?: React.ReactNode;
  /** tabs or filters that belong to the header (segment controls, chips) */
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      <h1 className="display">
        {title}
        {tail && <> <span className="tail">{tail}</span></>}
      </h1>
      {intro && <div className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">{intro}</div>}
      {more && (
        <details className="group/more mt-2 max-w-3xl">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="inline-block transition-transform duration-200 group-open/more:rotate-90" aria-hidden>›</span>
            <Tx>More about this page</Tx>
          </summary>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">{more}</div>
        </details>
      )}
      {children && <div className="mt-6">{children}</div>}
    </header>
  );
}
