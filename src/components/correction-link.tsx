"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquareWarningIcon } from "lucide-react";
import { useT } from "@/components/locale-provider";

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
        <MessageSquareWarningIcon className="size-3.5" aria-hidden /> {label}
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
