import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LanguageToggle } from "@/components/landing/language-toggle";
import { PUBLIC_LANGS, type LangParams } from "@/lib/i18n/public-locale";
import { APP_STORE, SOCIAL } from "../social";

// Chrome (header + footer) per le pagine pubbliche: / (e /en), /privacy,
// /cookie, /termini, /delete-account, /support. Colori espliciti, gli stessi dell'app
// (sfondo, blu primario, verde entrate), ognuno col suo `dark:`. NON monta
// StoreProvider/Supabase (pagine no-auth). Bilingue IT/EN: ogni pagina esiste
// già pronta in tutte e due le lingue, la copia la sceglie chi serve il sito —
// vedi src/lib/i18n/public-locale.ts.

const footLink =
  "text-[13.5px] text-[#5d6679] dark:text-[#a3abba] transition-colors hover:text-[#1c2336] dark:hover:text-[#eef1f6]";

const COPY = {
  it: {
    download: "Scarica",
    privacyPolicy: "Privacy",
    cookiePolicy: "Cookie",
    terms: "Termini",
    deleteAccount: "Elimina account",
    support: "Assistenza",
    copyright: "un progetto italiano, personale e senza scopo di lucro.",
  },
  en: {
    download: "Download",
    privacyPolicy: "Privacy",
    cookiePolicy: "Cookies",
    terms: "Terms",
    deleteAccount: "Delete account",
    support: "Support",
    copyright: "an Italian, personal, non-profit project.",
  },
} as const;

// Indirizzo ufficiale del sito: canonical, hreflang e Open Graph si risolvono
// da qui anche quando la pagina è aperta dal vecchio indirizzo di Vercel.
export const metadata: Metadata = {
  metadataBase: new URL("https://budgetbase.it"),
};

// `compact`: nell'header, sotto i 430 px il nome lascia spazio a lingua e tema.
function Wordmark({ home, compact = false }: { home: string; compact?: boolean }) {
  return (
    <Link href={home} className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-mark.png"
        alt=""
        width={28}
        height={28}
        className="h-7 w-7 rounded-[8px]"
      />
      <span className={(compact ? "[@media(max-width:430px)]:sr-only " : "") + "text-[16px] font-bold tracking-[-0.01em] " + (compact ? "text-white" : "text-[#1c2336] dark:text-[#eef1f6]")}>
        BudgetBase
      </span>
    </Link>
  );
}

// Solo le due copie costruite qui: un'altra «lingua» nell'indirizzo non esiste.
export const dynamicParams = false;
export function generateStaticParams() {
  return PUBLIC_LANGS.map((lang) => ({ lang }));
}

export default function PublicLayout({
  children,
  params,
}: { children: React.ReactNode } & LangParams) {
  const locale = params.lang;
  const c = COPY[locale];
  const home = locale === "en" ? "/en" : "/";
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fb] dark:bg-[#121418] text-[#1c2336] dark:text-[#eef1f6] antialiased">
      {/* `dark` qui: su un verde scuro lingua e tema vogliono i colori da tema scuro. */}
      <header className="dark sticky top-0 z-40 bg-[#08694C]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <Wordmark home={home} compact />
          <div className="flex items-center gap-2">
            <LanguageToggle locale={locale} />
            <ThemeToggle variant="icon" />
            <a
              href={APP_STORE}
              className="ml-1 inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[14px] font-bold text-[#08694C] transition-colors hover:bg-[#DFF5E6] [@media(max-width:340px)]:hidden"
            >
              {c.download}
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#e3e6ee] dark:border-[#262a33]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between">
          <Wordmark home={home} />
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/privacy" className={footLink}>
              {c.privacyPolicy}
            </Link>
            <Link href="/cookie" className={footLink}>
              {c.cookiePolicy}
            </Link>
            <Link href="/termini" className={footLink}>
              {c.terms}
            </Link>
            <Link href="/delete-account" className={footLink}>
              {c.deleteAccount}
            </Link>
            <Link href="/support" className={footLink}>
              {c.support}
            </Link>
            {SOCIAL.map((p) => (
              <a key={p.url} href={p.url} rel="me noopener" target="_blank" className={footLink}>
                {p.name}
              </a>
            ))}
          </nav>
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-10 text-[13px] text-[#8a92a3] dark:text-[#7b8394]">
          © {new Date().getFullYear()} BudgetBase (budgetbase.it) — {c.copyright}
        </div>
      </footer>
    </div>
  );
}
