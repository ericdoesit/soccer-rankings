/** Check, cross and arrow marks, in the text color around them. Decorative unless given a `label` for screen readers. */
type Props = { label?: string; className?: string };
const a11y = (label?: string) => (label ? { role: "img", "aria-label": label } : { "aria-hidden": true });
const size = "inline-block h-[0.72em] w-auto shrink-0";

export function Check({ label, className = "" }: Props) {
  return (
    <svg viewBox="0 0 51.72 41.23" fill="currentColor" {...a11y(label)} className={`${size} ${className}`}>
      <path d="M46.2.27L15.36,31.12l-9.84-9.84c-.18-.18-.42-.27-.66-.27s-.48.09-.65.27l-3.94,3.93c-.17.17-.27.41-.27.66s.1.48.27.65l14.43,14.43c.18.18.41.28.66.28s.48-.1.65-.28L51.44,5.52c.18-.17.28-.41.28-.65s-.1-.48-.28-.66l-3.93-3.94c-.17-.17-.41-.27-.65-.27s-.48.1-.66.27h0Z" />
    </svg>
  );
}

export function Cross({ label, className = "" }: Props) {
  return (
    <svg viewBox="0 0 44.11 44.11" fill="currentColor" {...a11y(label)} className={`${size} ${className}`}>
      <path d="M38.56.28c-5,4.92-10.32,10.19-15.73,15.57-.43.43-1.12.43-1.55,0C15.88,10.46,10.55,5.19,5.55.28c-.4-.39-1.05-.37-1.47.04C2.82,1.56,1.56,2.82.32,4.08c-.41.42-.43,1.07-.04,1.47,4.92,5,10.19,10.32,15.57,15.73.43.43.43,1.12,0,1.55-5.39,5.4-10.66,10.73-15.57,15.73-.39.4-.37,1.05.04,1.47,1.24,1.26,2.5,2.52,3.76,3.76.42.41,1.07.43,1.47.04,5-4.92,10.32-10.19,15.73-15.57.43-.43,1.12-.43,1.55,0,5.4,5.39,10.73,10.66,15.73,15.57.4.39,1.05.37,1.47-.04,1.26-1.24,2.52-2.5,3.76-3.76.41-.42.43-1.07.04-1.47-4.92-5-10.19-10.32-15.57-15.73-.43-.43-.43-1.12,0-1.55,5.39-5.4,10.66-10.73,15.57-15.73.39-.4.37-1.05-.04-1.47-1.24-1.26-2.5-2.52-3.76-3.76C39.61-.09,38.96-.11,38.56.28Z" />
    </svg>
  );
}

/** points up; `down` flips it. The sort arrows in table-sorter.css use the same shape. */
export function Arrow({ down, label, className = "" }: Props & { down?: boolean }) {
  return (
    <svg viewBox="0 0 89.41 46.68" fill="currentColor" {...a11y(label)} className={`inline-block h-[0.45em] w-auto shrink-0 align-middle ${down ? "rotate-180" : ""} ${className}`}>
      <path d="M87.42,46.68H1.98c-1.76,0-2.64-2.13-1.4-3.38L43.3.58c.78-.77,2.03-.77,2.8,0l42.72,42.72C90.07,44.55,89.18,46.68,87.42,46.68Z" />
    </svg>
  );
}
