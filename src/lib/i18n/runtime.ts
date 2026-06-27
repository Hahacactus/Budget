// =============================================================================
// i18n runtime — stato modulo (non-React) letto da formatMoney/formatDate/t.
// =============================================================================
// `formatMoney`/`formatDate` (utils.ts) sono chiamate in decine di componenti
// senza passare props: leggono lingua+valuta correnti da QUI. Il LocaleProvider
// aggiorna questo stato con `setRuntime(...)` e poi forza un remount dell'albero
// (key), così tutte le formattazioni si ricalcolano senza refactor dei call-site.
// =============================================================================

import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  intlLocaleFor,
  type CurrencyCode,
  type Locale,
} from "./config";

let _locale: Locale = DEFAULT_LOCALE;
let _currency: CurrencyCode = DEFAULT_CURRENCY;

export function getLocale(): Locale {
  return _locale;
}

export function getCurrency(): CurrencyCode {
  return _currency;
}

export function getIntlLocale(): string {
  return intlLocaleFor(_locale);
}

export function setRuntime(locale: Locale, currency: CurrencyCode): void {
  _locale = locale;
  _currency = currency;
}
