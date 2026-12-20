import type { T } from "@/lib/i18n";

/** reasons are written in English by the data build; numbers and state codes are pulled out first */
export function reasonT(r: string, t: T) {
  const m = r.match(/^fewer than (\d+) (.+)$/);
  if (m) return t("fewer than {n} " + m[2].replace(/\d+/g, "#"), { n: m[1] });
  const st = r.match(/^([A-Z]{2}) teams aren't ranked (.*)$/);
  if (st) return t("{s} teams aren't ranked (limited competition against the West)", { s: st[1] });
  const ns = r.match(/^no games yet this season \((.+)\)$/);
  if (ns) return t("no games yet this season ({s})", { s: ns[1] });
  return t(r);
}
