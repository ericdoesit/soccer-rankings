import { Fragment, type ReactNode } from "react";

/** Trophy mark, in the text color around it. `label` names it for screen readers. */
export function Trophy({ label, className = "h-[1.1rem] w-auto" }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 30.5 40.5" fill="currentColor" role="img" aria-label={label} className={`inline-block shrink-0 ${className}`}>
      <path d="M10.25,36.5h10c.69,0,1.25-.56,1.25-1.25s-.56-1.25-1.25-1.25h-10c-.69,0-1.25.56-1.25,1.25S9.56,36.5,10.25,36.5Z" />
      <path d="M29.25,5h-2.89c.09-1.29.14-2.55.14-3.75,0-.69-.56-1.25-1.25-1.25H5.25c-.69,0-1.25.56-1.25,1.25,0,1.2.05,2.46.14,3.75H1.25c-.69,0-1.25.56-1.25,1.25v3c0,3.79,2.92,6.93,6.68,7.23q.17.43.36.84c1.8,3.98,4.27,6.47,6.96,7.05v5.63h-7.75c-.69,0-1.25.56-1.25,1.25v6.75h-1.75c-.69,0-1.25.56-1.25,1.25s.56,1.25,1.25,1.25h24c.69,0,1.25-.56,1.25-1.25s-.56-1.25-1.25-1.25h-1.75v-6.75c0-.69-.56-1.25-1.25-1.25h-7.75v-5.63c2.69-.58,5.16-3.07,6.96-7.05q.19-.41.36-.84c3.76-.3,6.68-3.44,6.68-7.23v-3C30.5,5.56,29.94,5,29.25,5ZM28,7.5v1.75c0,2.06-1.3,3.85-3.21,4.49.58-1.93,1.02-4.02,1.31-6.24H28ZM15.25,22c-2.12,0-4.28-2.08-5.93-5.71-1.67-3.68-2.66-8.56-2.8-13.79h17.46c-.14,5.23-1.13,10.11-2.8,13.79C19.53,19.92,17.37,22,15.25,22ZM5.71,13.74c-1.91-.64-3.21-2.43-3.21-4.49v-1.75h1.9C4.69,9.72,5.13,11.81,5.71,13.74ZM23,32.5v5.5H7.5v-5.5H23Z" />
    </svg>
  );
}

/** Text with the trophy where it says {trophy}. */
export function withTrophy(s: string, label: string): ReactNode {
  return s.split("{trophy}").map((part, i) => (
    <Fragment key={i}>{i > 0 && <Trophy label={label} className="h-[1.21em] w-auto align-[-0.2em]" />}{part}</Fragment>));
}
