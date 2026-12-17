import { ES } from "./es";

/**
 * English / Spanish. The English text is the key: t("Rankings") → "Clasificaciones" in Spanish,
 * and any text without a Spanish entry yet shows in English. Placeholders: t("{n} games", { n: 4 }).
 *
 * The language is a cookie ("lang"), set by the EN / ES switch in the header. src/proxy.ts serves
 * /en/… or /es/… (app/[lang]) behind the same address, so links never change and both versions are
 * built ahead like before.
 */
export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const isLocale = (x: unknown): x is Locale => x === "en" || x === "es";

export type T = (text: string, vars?: Record<string, string | number>) => string;

export function translator(lang: Locale): T {
  return (text, vars) => {
    let out = lang === "es" ? ES[text] ?? text : text;
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
    return out;
  };
}

/** t() for a page or layout from its route params */
export async function tFor(params: Promise<{ lang?: string }> | { lang?: string }): Promise<{ lang: Locale; t: T }> {
  const { lang } = await params;
  const l = isLocale(lang) ? lang : "en";
  return { lang: l, t: translator(l) };
}

/** Number and date formats for the language */
export const numberLocale = (lang: Locale) => (lang === "es" ? "es-US" : "en-US");
