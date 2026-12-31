"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Smoothly scroll back to the top whenever the route changes (unless jumping to a #hash). */
export function ScrollToTop() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (typeof window === "undefined" || window.location.hash) return;
    // Wait one frame so Next.js finishes committing the new page before scrolling smoothly.
    const id = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
