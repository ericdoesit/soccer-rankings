import { Fragment, type ReactNode } from "react";

/** Renders **bold** inside a translated sentence with the site's emphasis style. */
export function rich(s: string, strongClass = "text-foreground"): ReactNode {
  return s.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? <strong key={i} className={strongClass}>{part}</strong> : <Fragment key={i}>{part}</Fragment>);
}
