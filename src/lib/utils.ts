import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getCurrency, getIntlLocale } from "./i18n/runtime";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Valuta e locale di formattazione vengono letti a runtime da i18n/runtime
// (impostati dal LocaleProvider). `currency` esplicito ha la precedenza.
export function formatMoney(value: number, currency?: string) {
  return new Intl.NumberFormat(getIntlLocale(), {
    style: "currency",
    currency: currency ?? getCurrency(),
    maximumFractionDigits: 2,
  }).format(value);
}

/** Parse SICURO di una data ISO `yyyy-mm-dd` come MEZZANOTTE LOCALE.
 *  `new Date("yyyy-mm-dd")` la interpreta come mezzanotte UTC: nei fusi a
 *  OVEST di UTC i getter locali (`getFullYear`/`getMonth`/`getDate`) tornano
 *  il giorno/mese/anno PRECEDENTE — bug reale per gli utenti UTC− (in Italia
 *  non si vede). Stesso idioma già usato in recurrence.ts. Le stringhe con
 *  orario (ISO completo) passano dal parse nativo. */
export function parseIsoDate(value: string): Date {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(value);
}

export function formatDate(value: string | Date, opts?: Intl.DateTimeFormatOptions) {
  const d = typeof value === "string" ? parseIsoDate(value) : value;
  // Data assente o non valida → stringa vuota invece di un'eccezione.
  // `Intl.format` su un Date invalido lancia RangeError, e basta un campo data
  // svuotato (o uno scontrino senza data leggibile) per far esplodere l'intera
  // pagina: un'etichetta vuota è sempre preferibile a una schermata di errore.
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(getIntlLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(d);
}

export function monthKey(date: string | Date) {
  // Fast-path esatto per le stringhe ISO: niente Date, niente fuso.
  if (typeof date === "string" && /^\d{4}-\d{2}/.test(date)) {
    return date.slice(0, 7);
  }
  const d = typeof date === "string" ? parseIsoDate(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function yearKey(date: string | Date) {
  if (typeof date === "string" && /^\d{4}-/.test(date)) {
    return date.slice(0, 4);
  }
  const d = typeof date === "string" ? parseIsoDate(date) : date;
  return String(d.getFullYear());
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** Messaggio leggibile da un errore `unknown` (catch strict-safe).
 *  Replica esattamente il vecchio idioma `String(err?.message ?? err)`. */
export function errorMessage(e: unknown): string {
  const m =
    typeof e === "object" && e !== null
      ? (e as { message?: unknown }).message
      : undefined;
  return String(m ?? e);
}

export const MONTHS_IT = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

/** Nome del mese (0-based) nella lingua corrente, con iniziale maiuscola.
 *  Sostituisce MONTHS_IT[index] dove il valore finisce nell'interfaccia. */
export function monthName(index: number, style: "long" | "short" = "long"): string {
  const s = new Intl.DateTimeFormat(getIntlLocale(), { month: style }).format(
    new Date(2021, ((index % 12) + 12) % 12, 1)
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Puntatore "grosso" (touch): su questi dispositivi l'autofocus nei dialog fa
 *  aprire la tastiera all'apertura → il menu di creazione viene spinto su e
 *  bisogna chiuderla per vederlo. I chiamanti disattivano l'autofocus se true.
 *  SSR-safe (false lato server: i dialog si montano solo lato client all'apertura). */
export function isCoarsePointer(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}
