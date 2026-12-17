"use client";

/**
 * Teams a visitor follows, kept in their own browser (localStorage), no account needed.
 * Components re-render through useFollowed() when the list changes, in this tab or another.
 */
import { useSyncExternalStore } from "react";

const KEY = "followed-teams";
const EVENT = "followed-teams-change";
const MAX = 25;
const EMPTY: number[] = [];
let cached: { raw: string | null; ids: number[] } = { raw: null, ids: EMPTY };

function read(): number[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (raw === cached.raw) return cached.ids;
  let ids: number[] = EMPTY;
  try { const v = JSON.parse(raw ?? "[]"); if (Array.isArray(v)) ids = v.filter((n) => Number.isInteger(n)).slice(0, MAX); } catch { /* bad value */ }
  cached = { raw, ids };
  return ids;
}

function write(ids: number[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX))); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** followed team ids, newest first (empty during server rendering) */
export function useFollowed(): number[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function toggleFollow(id: number) {
  const ids = read();
  write(ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids]);
}
