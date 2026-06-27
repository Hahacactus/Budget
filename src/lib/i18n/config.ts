// =============================================================================
// i18n — configurazione lingua & valuta
// =============================================================================
// Tipi e costanti condivisi tra runtime (modulo non-React letto da
// formatMoney/formatDate/t) e LocaleProvider (stato React + persistenza).
// =============================================================================

export type Locale = "it" | "en";
export type CurrencyCode =
  | "EUR"
  | "USD"
  | "GBP"
  | "CHF"
  | "JPY"
  | "CAD"
  | "AUD";

export const DEFAULT_LOCALE: Locale = "it";
export const DEFAULT_CURRENCY: CurrencyCode = "EUR";

export const LOCALES: { code: Locale; label: string }[] = [
  { code: "it", label: "Italiano" },
  { code: "en", label: "English" },
];

export const CURRENCIES: {
  code: CurrencyCode;
  label: string;
  symbol: string;
}[] = [
  { code: "EUR", label: "Euro", symbol: "€" },
  { code: "USD", label: "Dollaro USA", symbol: "$" },
  { code: "GBP", label: "Sterlina", symbol: "£" },
  { code: "CHF", label: "Franco svizzero", symbol: "CHF" },
  { code: "JPY", label: "Yen", symbol: "¥" },
  { code: "CAD", label: "Dollaro canadese", symbol: "CA$" },
  { code: "AUD", label: "Dollaro australiano", symbol: "A$" },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

/** Locale BCP-47 per Intl (formattazione numeri/date) in base alla lingua. */
export function intlLocaleFor(locale: Locale): string {
  return locale === "en" ? "en-US" : "it-IT";
}
