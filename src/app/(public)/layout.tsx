import * as React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LanguageToggle } from "@/components/landing/language-toggle";
import { getPublicLocale } from "@/lib/i18n/server-locale";

// Chrome (header + footer) per le pagine pubbliche: /scarica, /privacy,
// /cookie, /termini. Art-directed in chiaro con palette esplicita → indipendente
// dal tema dark dell'app. NON monta StoreProvider/Supabase (pagine no-auth).
// Bilingue IT/EN: la lingua è scelta lato server (cookie fv-locale +
// Accept-Language) — vedi getPublicLocale + LanguageToggle.

const navLink =
  "text-[14px] font-medium text-[#4a5468] dark:text-[#aeb6c6] transition-colors hover:text-[#161b2e] dark:hover:text-[#f1f4fb]";
const footLink =
  "text-[13.5px] text-[#64708d] dark:text-[#94a0b5] transition-colors hover:text-[#161b2e] dark:hover:text-[#f1f4fb]";

const COPY = {
  it: {
    features: "Funzionalità",
    security: "Sicurezza",
    privacy: "Privacy",
    login: "Accedi",
    download: "Scarica",
    footTagline:
      "Il budget personale che resta semplice — e privato. Traccia, pianifica e tieni i tuoi dati al sicuro.",
    product: "Prodotto",
    downloadApp: "Scarica l'app",
    legal: "Legale",
    privacyPolicy: "Privacy Policy",
    cookiePolicy: "Cookie Policy",
    terms: "Termini e Condizioni",
    deleteAccount: "Elimina account",
    copyright: "progetto personale, senza scopo di lucro.",
    dataYours: "I tuoi dati restano tuoi.",
  },
  en: {
    features: "Features",
    security: "Security",
    privacy: "Privacy",
    login: "Sign in",
    download: "Download",
    footTagline:
      "The personal budget that stays simple — and private. Track, plan, and keep your data safe.",
    product: "Product",
    downloadApp: "Download the app",
    legal: "Legal",
    privacyPolicy: "Privacy Policy",
    cookiePolicy: "Cookie Policy",
    terms: "Terms & Conditions",
    deleteAccount: "Delete account",
    copyright: "a personal, non-profit project.",
    dataYours: "Your data stays yours.",
  },
} as const;

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = getPublicLocale();
  const c = COPY[locale];
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f7fb] dark:bg-[#0f1422] text-[#1b2238] dark:text-[#e6ebf4] antialiased">
      <header className="sticky top-0 z-40 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#f6f7fb]/80 dark:bg-[#0f1422]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/scarica" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-mark.png"
              alt="BudgetBase"
              width={32}
              height={32}
              className="h-8 w-8 rounded-[9px] shadow-[0_4px_10px_-4px_rgba(20,28,55,0.5)]"
            />
            <span className="text-[17px] font-semibold tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
              BudgetBase
            </span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            <a href="/scarica#funzionalita" className={navLink}>
              {c.features}
            </a>
            <a href="/scarica#sicurezza" className={navLink}>
              {c.security}
            </a>
            <Link href="/privacy" className={navLink}>
              {c.privacy}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageToggle locale={locale} />
            <ThemeToggle variant="icon" />
            <Link
              href="/login"
              className="hidden h-10 items-center rounded-xl px-4 text-sm font-semibold text-[#20284a] dark:text-[#d2d9e8] transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.08] sm:inline-flex"
            >
              {c.login}
            </Link>
            <Link
              href="/scarica"
              className="inline-flex h-10 items-center rounded-xl bg-[#20284a] dark:bg-[#33406e] px-4 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              {c.download}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#181d2c]">
        <div className="mx-auto max-w-6xl px-5 py-12">
          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-mark.png"
                  alt=""
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-lg"
                />
                <span className="text-[15px] font-semibold text-[#161b2e] dark:text-[#f1f4fb]">
                  BudgetBase
                </span>
              </div>
              <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
                {c.footTagline}
              </p>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8a93a8] dark:text-[#828da2]">
                {c.product}
              </h3>
              <ul className="mt-3 space-y-2">
                <li>
                  <a href="/scarica#funzionalita" className={footLink}>
                    {c.features}
                  </a>
                </li>
                <li>
                  <Link href="/scarica" className={footLink}>
                    {c.downloadApp}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className={footLink}>
                    {c.login}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8a93a8] dark:text-[#828da2]">
                {c.legal}
              </h3>
              <ul className="mt-3 space-y-2">
                <li>
                  <Link href="/privacy" className={footLink}>
                    {c.privacyPolicy}
                  </Link>
                </li>
                <li>
                  <Link href="/cookie" className={footLink}>
                    {c.cookiePolicy}
                  </Link>
                </li>
                <li>
                  <Link href="/termini" className={footLink}>
                    {c.terms}
                  </Link>
                </li>
                <li>
                  <Link href="/delete-account" className={footLink}>
                    {c.deleteAccount}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-black/[0.06] dark:border-white/[0.08] pt-6 text-[13px] text-[#8a93a8] dark:text-[#828da2] sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} BudgetBase — {c.copyright}
            </p>
            <p>{c.dataYours}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
