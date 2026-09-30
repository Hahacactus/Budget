"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

// Interruttore lingua per l'header pubblico (le pagine sono server-rendered).
// Scrive il cookie `fv-locale` (letto lato server da getPublicLocale) e ANCHE
// `localStorage.fv-locale` (così l'app client resta in sync), poi fa refresh
// per ri-renderizzare la pagina nella lingua scelta. La pagina principale ha un
// indirizzo per lingua (`/` e `/en`, che vince sul cookie): lì si cambia pagina.
export function LanguageToggle({ locale }: { locale: Locale }) {
  const router = useRouter();

  const set = (l: Locale) => {
    if (l === locale) return;
    document.cookie = `fv-locale=${l}; path=/; max-age=31536000; samesite=lax`;
    try {
      window.localStorage.setItem("fv-locale", l);
    } catch {
      /* incognito: ignora */
    }
    const path = window.location.pathname;
    if (path === "/" || path === "/en") {
      window.location.assign(l === "en" ? "/en" : "/");
      return;
    }
    router.refresh();
  };

  const opt = (l: Locale, label: string) => (
    <button
      type="button"
      onClick={() => set(l)}
      aria-pressed={locale === l}
      className={
        "rounded-md px-1.5 py-0.5 text-[12px] font-semibold transition-colors " +
        (locale === l
          ? "bg-white dark:bg-[#2a3350] text-[#161b2e] dark:text-[#f1f4fb] shadow-sm"
          : "text-[#64708d] dark:text-[#94a0b5] hover:text-[#161b2e] dark:hover:text-[#f1f4fb]")
      }
    >
      {label}
    </button>
  );

  return (
    <div
      className="flex items-center gap-0.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.03] dark:bg-white/[0.06] p-0.5"
      aria-label="Language / Lingua"
    >
      <Globe className="ml-1 mr-0.5 h-3.5 w-3.5 text-[#8a93a8]" aria-hidden />
      {opt("it", "IT")}
      {opt("en", "EN")}
    </div>
  );
}
