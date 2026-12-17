"use client";

import { useLocale, useT } from "@/components/locale-provider";

/**
 * EN / ES switch beside the light/dark button, in the same round pill. The choice is a cookie
 * ("lang", one year) that src/proxy.ts reads on every page; the page reloads in the new language.
 */
/** the proxy reads this cookie to serve /en or /es (src/proxy.ts) */
function saveLanguage(next: "en" | "es") {
  document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

export function LanguageToggle() {
  const lang = useLocale();
  const t = useT();
  const es = lang === "es";
  const set = (next: "en" | "es") => {
    if (next === lang) return;
    saveLanguage(next);
  };
  const label = (code: "en" | "es", text: string) => (
    <button
      type="button"
      onClick={() => set(code)}
      lang={code}
      aria-label={code === "en" ? "English" : "Español"}
      className={`px-0.5 transition-colors duration-300 ease-out outline-none focus-visible:underline ${lang === code ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
    >
      {text}
    </button>
  );
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-semibold shadow-[var(--surface-shadow)]">
      {label("en", "EN")}
      <button
        type="button"
        role="switch"
        aria-checked={es}
        aria-label={t("Language")}
        title="English / Español"
        onClick={() => set(es ? "en" : "es")}
        className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-foreground outline-none transition-colors duration-300 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <span
          aria-hidden
          className={`absolute top-[3px] left-[3px] size-4 rounded-full bg-background shadow-sm transition-transform duration-300 ease-out ${es ? "translate-x-4" : ""}`}
        />
      </button>
      {label("es", "ES")}
    </div>
  );
}
