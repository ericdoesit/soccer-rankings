"use client";

/**
 * Events a visitor tracks, kept in their own browser (localStorage), no account needed.
 * The name and dates are saved with the id so the home page can list them without another request.
 */
import { useSyncExternalStore } from "react";

export interface TrackedEvent { id: number; name: string; start: string; end: string | null; place: string }

const KEY = "followed-events";
const EVENT = "followed-events-change";
const MAX = 25;
const EMPTY: TrackedEvent[] = [];
let cached: { raw: string | null; list: TrackedEvent[] } = { raw: null, list: EMPTY };

function read(): TrackedEvent[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (raw === cached.raw) return cached.list;
  let list: TrackedEvent[] = EMPTY;
  try {
    const v = JSON.parse(raw ?? "[]");
    if (Array.isArray(v)) list = v.filter((e) => e && Number.isInteger(e.id) && typeof e.name === "string").slice(0, MAX);
  } catch { /* bad value */ }
  cached = { raw, list };
  return list;
}

function write(list: TrackedEvent[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** tracked events, newest first (empty during server rendering) */
export function useTrackedEvents(): TrackedEvent[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function toggleTrackEvent(e: TrackedEvent) {
  const list = read();
  write(list.some((x) => x.id === e.id) ? list.filter((x) => x.id !== e.id) : [e, ...list]);
}
