/** "14:00 PST" → "2:00 PM"; anything else is returned as it is */
export function clockTime(time: string): string {
  const m = /^(\d{1,2}):(\d{2})(?:\s+[A-Z]{2,4})?$/.exec(time.trim());
  if (!m) return time;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}
