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

/** Una percentuale nella lingua dell'app — «26,9» in italiano, «26.9» in
 *  inglese —, senza il simbolo: lo mette chi la stampa. */
export function formatPct(value: number, digits = 1): string {
  return new Intl.NumberFormat(getIntlLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Etichetta compatta per le tacche degli assi dei grafici.
 *
 *  Serve un formato corto (lo spazio a sinistra dell'asse è poco) che pero'
 *  resti ESATTO: la versione precedente era `${(v/1000).toFixed(0)}k` e
 *  arrotondava all'intero di migliaia, quindi tacche diverse finivano con la
 *  stessa etichetta — un asse 0/500/1000/1500/2000 si leggeva
 *  "0k, 1k, 1k, 2k, 2k" — e sotto i mille collassava tutto a "0k". In un'app
 *  di finanza un 500 etichettato "1k" non e' solo brutto: e' un numero falso.
 *
 *  Regole: sotto mille il numero pieno; da mille in su una cifra decimale solo
 *  se serve (1500 → "1,5k", 2000 → "2k"); da un milione in su la stessa cosa
 *  con "M". Il separatore decimale segue la lingua attiva. */
export function formatAxisTick(value: number): string {
  const abs = Math.abs(value);
  const nf = (v: number, digits: number) =>
    new Intl.NumberFormat(getIntlLocale(), {
      maximumFractionDigits: digits,
    }).format(v);
  if (abs < 1000) return nf(value, 0);
  if (abs < 1_000_000) return `${nf(value / 1000, 1)}k`;
  return `${nf(value / 1_000_000, 1)}M`;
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
const nameCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

/** Ordine alfabetico dei nomi nei menu (categorie, fornitori): maiuscole,
 *  accenti e numeri come li legge una persona («Bar 2» prima di «Bar 10»). */
export function byName(a: { name: string }, b: { name: string }): number {
  return nameCollator.compare(a.name.trim(), b.name.trim());
}

export function isCoarsePointer(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

/** true se `a` scorre davvero: overflow auto/scroll e contenuto che eccede. */
export function scrolls(a: HTMLElement): boolean {
  const oy = getComputedStyle(a).overflowY;
  return (oy === "auto" || oy === "scroll") && a.scrollHeight > a.clientHeight;
}

/** Porta `el` in vista dentro ogni contenitore che scorre (menu, finestre),
 *  uno per uno; la pagina no. A mano: `scrollIntoView` su iOS sposta anche
 *  gli antenati e fa saltare la pagina. */
export function revealInScrollers(el: HTMLElement, behavior: ScrollBehavior = "smooth"): void {
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    if (!scrolls(a)) continue;
    const r = el.getBoundingClientRect();
    const view = a.getBoundingClientRect().top + a.clientTop;
    if (r.bottom > view + a.clientHeight)
      a.scrollBy({ top: r.bottom - view - a.clientHeight + 12, behavior });
    else if (r.top < view) a.scrollBy({ top: r.top - view - 12, behavior });
  }
}

/** `/transactions/` → `/transactions`. Nell'app (export statico con
 *  `trailingSlash`) `usePathname()` chiude con la barra: un confronto col
 *  percorso nudo falliva, e il selettore del conto c'era solo in Dashboard. */
export function routePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}
