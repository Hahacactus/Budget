"use client";

import * as React from "react";
import {
  CURRENCY_CODES,
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  type CurrencyCode,
  type Locale,
} from "./config";
import { setRuntime } from "./runtime";
import { t as translate } from "./dictionaries";

// =============================================================================
// LocaleProvider — lingua + valuta (persistite su localStorage)
// =============================================================================
// Pattern come theme-context. Su cambio lingua/valuta:
//  1. aggiorna il runtime (così formatMoney/formatDate/t leggono i nuovi valori)
//  2. persiste su localStorage + aggiorna <html lang>
//  3. cambia la `key` del wrapper figli → React rimonta l'albero dell'UI e tutte
//     le formattazioni/traduzioni si ricalcolano (i call-site di formatMoney non
//     consumano un context, quindi serve il remount per aggiornarli).
// Sta DENTRO StoreProvider (vedi (main)/layout.tsx): il remount NON ricarica i
// dati, solo la presentazione. È un'azione rara (impostazioni) → costo trascurabile.
// =============================================================================

const LOCALE_STORAGE = "fv-locale";
const CURRENCY_STORAGE = "fv-currency";

interface LocaleContextValue {
  locale: Locale;
  currency: CurrencyCode;
  setLocale: (l: Locale) => void;
  setCurrency: (c: CurrencyCode) => void;
}

const LocaleContext = React.createContext<LocaleContextValue | null>(null);

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)fv-locale=(it|en)(?:;|$)/);
  return m ? (m[1] as Locale) : null;
}

/** Locale iniziale quando l'utente non ha ancora scelto (nessun localStorage):
 *  cookie `fv-locale` (impostato dall'interruttore del sito pubblico) → lingua
 *  del browser → default. Così un utente inglese trova subito l'app in inglese,
 *  e la scelta fatta sul sito pubblico viene rispettata anche dentro l'app. */
function detectInitialLocale(saved: string | null): Locale {
  if (saved === "en" || saved === "it") return saved;
  const cookie = readCookieLocale();
  if (cookie) return cookie;
  const nav =
    typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
  if (nav.startsWith("it")) return "it";
  if (nav.startsWith("en")) return "en";
  return nav ? "en" : DEFAULT_LOCALE;
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  // SSR-safe: parto dai default (server + primo render client identici), poi
  // leggo le preferenze salvate in effetto.
  const [locale, setLocaleState] = React.useState<Locale>(DEFAULT_LOCALE);
  const [currency, setCurrencyState] =
    React.useState<CurrencyCode>(DEFAULT_CURRENCY);

  React.useEffect(() => {
    try {
      const l = window.localStorage.getItem(LOCALE_STORAGE);
      const c = window.localStorage.getItem(CURRENCY_STORAGE);
      const loc: Locale = detectInitialLocale(l);
      const cur: CurrencyCode =
        c && (CURRENCY_CODES as string[]).includes(c)
          ? (c as CurrencyCode)
          : DEFAULT_CURRENCY;
      setRuntime(loc, cur);
      setLocaleState(loc);
      setCurrencyState(cur);
      document.documentElement.lang = loc;
    } catch {
      // localStorage può fallire in incognito — resto sui default
    }
  }, []);

  const setLocale = React.useCallback(
    (l: Locale) => {
      setRuntime(l, currency);
      try {
        window.localStorage.setItem(LOCALE_STORAGE, l);
        // Sincronizza col sito pubblico (server-rendered, legge il cookie).
        document.cookie = `${LOCALE_STORAGE}=${l}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        // ignore
      }
      document.documentElement.lang = l;
      setLocaleState(l);
    },
    [currency]
  );

  const setCurrency = React.useCallback(
    (c: CurrencyCode) => {
      setRuntime(locale, c);
      try {
        window.localStorage.setItem(CURRENCY_STORAGE, c);
      } catch {
        // ignore
      }
      setCurrencyState(c);
    },
    [locale]
  );

  const value: LocaleContextValue = {
    locale,
    currency,
    setLocale,
    setCurrency,
  };

  return (
    <LocaleContext.Provider value={value}>
      <React.Fragment key={`${locale}:${currency}`}>
        {children}
      </React.Fragment>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = React.useContext(LocaleContext);
  if (!ctx)
    throw new Error("useLocale deve essere usato dentro <LocaleProvider>");
  return ctx;
}

/** Hook di traduzione: ritorna `t`. La lingua corrente fa parte della key di
 *  remount del provider, quindi `t` legge sempre la lingua attiva. */
export function useT() {
  useLocale();
  return translate;
}
