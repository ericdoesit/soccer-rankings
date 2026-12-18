"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/locale-provider";


/** speech bubble with two lines of text: "leave a comment" (supplied by the site owner) */
function CorrectionIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 1 32 30" fill="currentColor" className={className} aria-hidden="true">
      <path d="M28,2.2H4c-1.7,0-3,1.3-3,3v16c0,1.6,1.3,3,3,3h2.5c.4,0,.8.3,1,.7l.8,3.1c.3.9,1,1.5,1.8,1.7.2,0,.4.1.7.1.6,0,1.2-.2,1.7-.7l4.6-4.6c.2-.2.5-.3.7-.3h10.2c1.7,0,3-1.4,3-3h0V5.2C31,3.5,29.7,2.2,28,2.2ZM29,21.2c0,.5-.4,1-1,1h-10.2c-.8,0-1.5.3-2.1.9l-4.6,4.6c-.2.2-.5.2-.7,0,0,0-.1-.2-.1-.2l-.9-3.1c-.4-1.3-1.6-2.2-2.9-2.2h-2.5c-.6,0-1-.5-1-1V5.2c0-.6.4-1,1-1h24c.6,0,1,.4,1,1V21.2Z" />
      <path d="M9,11h9c.6,0,1-.4,1-1s-.4-1-1-1h-9c-.6,0-1,.4-1,1S8.4,11,9,11Z" />
      <path d="M22,15h-13c-.6,0-1,.4-1,1s.4,1,1,1h13c.6,0,1-.4,1-1S22.6,15,22,15Z" />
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
