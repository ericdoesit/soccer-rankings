"use client";

/**
 * Vertical parallax for a cropped (object-cover) image: as the page scrolls, the picture lags behind
 * by sliding through the part the crop hides, so nothing is enlarged and no gap can open. Wrap it in a
 * positioned box. Still where there is no hidden height (narrow screens) or for reduced-motion visitors.
 */
import { useEffect, useRef, type ReactNode } from "react";

const SPEED = 0.3; // most the picture lags behind, as a share of the scroll distance
const HEADER = 64;

/** ratio: the image's width / height. rest: its vertical object-position (0 top, 1 bottom) before scrolling. */
export function Parallax({ ratio, x, rest, children }: { ratio: number; x: string; rest: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const img = box?.querySelector("img");
    if (!box || !img) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const move = () => {
      frame = 0;
      const spare = box.offsetWidth / ratio - box.offsetHeight;
      let y = rest;
      if (spare > 0 && !still.matches) {
        // slow enough that the hidden height lasts until the box has scrolled out of view
        const end = box.getBoundingClientRect().bottom + window.scrollY - HEADER;
        const speed = Math.min(SPEED, (rest * spare) / end);
        y = Math.max(0, rest - (speed * Math.min(window.scrollY, end)) / spare);
      }
      img.style.objectPosition = `${x} ${y * 100}%`;
    };
    const queue = () => { frame ||= requestAnimationFrame(move); };
    move();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      still.removeEventListener("change", queue);
    };
  }, [ratio, x, rest]);
  return <div ref={ref} className="absolute inset-0">{children}</div>;
}
