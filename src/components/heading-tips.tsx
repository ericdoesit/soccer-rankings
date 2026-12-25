"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The one explanation bubble for every ColumnHeading. Mounted once in the root layout and placed over the
 * page, so a short table or a scrolling card can't cut it off.
 */
export function HeadingTips() {
  const [tip, setTip] = useState<{ text: string; x: number; top: number; bottom: number } | null>(null);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const find = (e: Event) => {
      const el = e.target instanceof Element ? e.target : null;
      return el?.closest<HTMLElement>(".col-tip") ?? (el?.matches("th") ? el.querySelector<HTMLElement>(":scope > .col-tip") : null);
    };
    const show = (e: Event) => {
      const el = find(e);
      if (!el?.dataset.tip) return;
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip, x: r.left + r.width / 2, top: r.top, bottom: r.bottom });
    };
    const hide = () => setTip(null);
    const out = (e: Event) => { if (find(e)) hide(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("mouseover", show);
    document.addEventListener("mouseout", out);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", out);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("mouseover", show);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("focusin", show);
      document.removeEventListener("focusout", out);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  // keep the bubble on screen: centered under the heading, nudged in from the edges, above it when there's no room below
  useEffect(() => {
    const b = bubble.current;
    if (!b || !tip) return;
    const w = b.offsetWidth, h = b.offsetHeight, vw = document.documentElement.clientWidth;
    b.style.left = `${Math.max(8, Math.min(tip.x - w / 2, vw - w - 8))}px`;
    b.style.top = `${tip.bottom + 8 + h > window.innerHeight ? tip.top - h - 8 : tip.bottom + 8}px`;
    b.style.visibility = "visible";
  }, [tip]);

  if (!tip) return null;
  return <div key={tip.text + tip.x} ref={bubble} role="tooltip" className="col-tip-bubble" style={{ visibility: "hidden" }}><span>{tip.text}</span></div>;
}
