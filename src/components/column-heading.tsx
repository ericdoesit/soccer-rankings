/** A table heading that explains itself on hover, keyboard focus or tap. Styles: .col-tip in globals.css */
export function ColumnHeading({ label, tip, align = "right", wrap }: { label: string; tip: string; align?: "left" | "right"; wrap?: boolean }) {
  return (
    <span className="col-tip" tabIndex={0} data-align={align} data-wrap={wrap || undefined}>
      {label}
      <span role="tooltip">{tip}</span>
    </span>
  );
}
