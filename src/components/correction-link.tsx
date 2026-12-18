"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/locale-provider";


/** speech bubble with a pencil: "suggest a change" (supplied by the site owner) */
function CorrectionIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="4 53 78 86" fill="currentColor" className={className} aria-hidden="true">
      <path d="M78.65,58.5l-.12-.13c-1.79-1.79-4.14-2.68-6.5-2.68s-4.71.89-6.5,2.68l-8.54,8.54-28.99,29c-.28.28-.46.62-.54.98l-3.95,14.04c-.1.35-.1.71,0,1.08.3,1.06,1.4,1.68,2.46,1.38l14.04-3.95c.36-.08.71-.26.99-.54l21.19-21.19,16.34-16.35c1.79-1.79,2.69-4.14,2.69-6.49S80.36,60.27,78.65,58.5ZM28.32,108.58l2.09-7.45,5.35,5.35L28.32,108.58ZM58.72,85.52h0l-19.14,19.13-7.34-7.34,31.51-31.5,7.34,7.34L58.72,85.52ZM75.7,68.53l-1.78,1.78-7.34-7.34,1.78-1.78h0c1-1.01,2.33-1.51,3.67-1.51s2.66.5,3.67,1.51l.09.09c.95.99,1.42,2.29,1.42,3.58S76.71,67.53,75.7,68.53Z" />
      <path d="M6.23,82.62c0-3.72,3.01-6.74,6.74-6.74h53.91c3.72,0,6.73,3.01,6.74,6.73v35.94c0,3.72-3.02,6.74-6.74,6.74h-22.85c-.6,0-1.17.24-1.59.66l-10.36,10.36c-1.04,1.05-2.46,1.65-3.95,1.65-.48,0-.96-.06-1.43-.19-1.93-.49-3.45-1.97-3.99-3.89l-1.99-6.95c-.27-.97-1.15-1.63-2.16-1.63h-5.59c-3.73,0-6.74-3.02-6.74-6.74v-2.62c0-1.22.98-2.2,2.2-2.21t.05,0c1.23-.02,2.24.97,2.24,2.21v2.62c0,1.24,1.01,2.24,2.25,2.24h5.6c3.01.01,5.65,2,6.48,4.89l1.99,6.96c.05.19.15.36.29.49.44.44,1.15.44,1.59,0l10.34-10.36c1.26-1.27,2.98-1.98,4.77-1.97h22.85c1.24,0,2.25-1.01,2.25-2.25v-35.95c0-1.24-1.01-2.24-2.25-2.24H12.97c-1.24,0-2.25,1-2.25,2.24v10.92l2.49-3.02c.72-.86,2.07-1.01,2.99-.33.92.68,1.08,1.94.35,2.8l-6.36,7.5c-.1.13-.22.25-.36.35-.92.68-2.27.53-3-.33l-6.37-7.52c-.73-.86-.57-2.11.35-2.8.92-.68,2.26-.53,3,.33l2.55,3.02L6.23,82.62Z" />
    </svg>
  );
}

// built from parts and only put together when the menu opens, so page scrapers don't harvest the address
const parts = ["poolpartybellyflop", "gmail.com"];

/**
 * "Send a correction": a small menu that opens the visitor's own email (their mail app, Gmail,
 * Outlook or Yahoo) with a message naming the team or club and the page, or copies the address.
 */
export function CorrectionLink({ what, name, path, label, className = "" }: {
  what: "team" | "club";
  name: string;
  path: string;
  label: string;
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const to = parts.join("@");
  const subject = `Correction: ${name}`;
  const body = open
    ? `Page: ${window.location.origin}${path}\n${what === "team" ? "Team" : "Club"}: ${name}\n\nWhat should change (coach, club, age group, a missing game…):\n\n`
    : "";
  const q = (v: string) => encodeURIComponent(v);
  const links = open ? [
    { label: t("Email app"), href: `mailto:${to}?subject=${q(subject)}&body=${q(body)}` },
    { label: "Gmail", href: `https://mail.google.com/mail/?view=cm&fs=1&to=${q(to)}&su=${q(subject)}&body=${q(body)}` },
    { label: "Outlook", href: `https://outlook.live.com/mail/0/deeplink/compose?to=${q(to)}&subject=${q(subject)}&body=${q(body)}` },
    { label: "Yahoo", href: `https://compose.mail.yahoo.com/?to=${q(to)}&subject=${q(subject)}&body=${q(body)}` },
  ] : [];
  const copy = async () => {
    try { await navigator.clipboard.writeText(to); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  const item = "block w-full px-3 py-1.5 text-left text-sm hover:bg-muted";

  return (
    <span ref={box} className={`relative inline-block ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
        <CorrectionIcon className="size-4" /> {label}
      </button>
      {open && (
        <span role="menu" className="absolute left-0 top-full z-20 mt-1 block w-44 overflow-hidden rounded-md border border-border bg-background py-1 shadow-lg">
          {links.map((l) => (
            <a key={l.label} role="menuitem" href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" className={item} onClick={() => setOpen(false)}>{l.label}</a>
          ))}
          <button type="button" role="menuitem" onClick={copy} className={`${item} border-t border-border`}>{copied ? t("Address copied") : t("Copy address")}</button>
        </span>
      )}
    </span>
  );
}
