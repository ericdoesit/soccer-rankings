/** A table heading that explains itself on hover, keyboard focus or tap. The bubble is drawn by HeadingTips. */
export function ColumnHeading({ label, tip, wrap }: { label: string; tip: string; wrap?: boolean }) {
  return <span className="col-tip" tabIndex={0} data-tip={tip} aria-description={tip} data-wrap={wrap || undefined}>{label}</span>;
}
