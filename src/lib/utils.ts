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

export function formatDate(value: string | Date, opts?: Intl.DateTimeFormatOptions) {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(getIntlLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(d);
}

export function monthKey(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function yearKey(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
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
