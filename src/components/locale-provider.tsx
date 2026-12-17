"use client";

import { createContext, useContext, useMemo } from "react";
import { translator, type Locale, type T } from "@/lib/i18n";

const LocaleContext = createContext<Locale>("en");

/** The page language for client components (set once in the root layout) */
export function LocaleProvider({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={lang}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

/** t() in a client component */
export function useT(): T {
  const lang = useLocale();
  return useMemo(() => translator(lang), [lang]);
}

/** Translated text inside a component shared by server and client pages: <Tx>More about this page</Tx> */
export function Tx({ children }: { children: string }) {
  return <>{useT()(children)}</>;
}
