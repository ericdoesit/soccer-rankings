import { Fragment, type ReactNode } from "react";

/** Trophy mark, in the text color around it. `label` names it for screen readers. */
export function Trophy({ label, className = "h-4 w-auto" }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 30 40" fill="currentColor" role="img" aria-label={label} className={`inline-block shrink-0 ${className}`}>
      <path fillRule="evenodd" d="M6.01,2c.12,5.56,1.19,10.53,2.83,14.14,1.78,3.92,4.03,5.86,6.16,5.86s4.38-1.94,6.16-5.86c1.64-3.61,2.71-8.58,2.83-14.14H6.01ZM5,0h20c.55,0,1,.45,1,1,0,1.36-.06,2.7-.16,4h3.16c.55,0,1,.45,1,1v3c0,3.73-2.92,6.78-6.6,6.99q-.2.5-.42.98c-1.65,3.64-4.04,6.42-6.98,6.94v6.09h8c.55,0,1,.45,1,1v7h2c.55,0,1,.45,1,1s-.45,1-1,1H3c-.55,0-1-.45-1-1s.45-1,1-1h2v-7c0-.55.45-1,1-1h8v-6.09c-2.94-.52-5.33-3.3-6.98-6.94q-.22-.48-.42-.98c-3.68-.21-6.6-3.26-6.6-6.99v-3c0-.55.45-1,1-1h3.16c-.1-1.3-.16-2.64-.16-4C4,.45,4.45,0,5,0ZM4.37,7c.31,2.48.81,4.79,1.47,6.86-2.2-.52-3.84-2.5-3.84-4.86v-2H4.37ZM24.16,13.86c.66-2.07,1.16-4.38,1.47-6.86h2.37v2C28,11.36,26.36,13.34,24.16,13.86ZM15,32H7v6h16v-6H15ZM9,35c0-.55.45-1,1-1h10c.55,0,1,.45,1,1s-.45,1-1,1h-10C9.45,36,9,35.55,9,35Z" />
    </svg>
  );
}

/** Text with the trophy where it says {trophy}. */
export function withTrophy(s: string, label: string): ReactNode {
  return s.split("{trophy}").map((part, i) => (
    <Fragment key={i}>{i > 0 && <Trophy label={label} className="h-[1.1em] w-auto align-[-0.15em]" />}{part}</Fragment>));
}
