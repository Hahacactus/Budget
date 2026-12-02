// =============================================================================
// recurrence.ts — generazione delle occorrenze di un movimento ricorrente.
// =============================================================================
// Puro, senza side-effect. Usato sia dal form (preview + conteggio) sia dalla
// pagina movimenti (generazione effettiva delle righe da inserire in bulk).
//
// Le date sono `yyyy-mm-dd` (come `Transaction.date`). Usiamo date-fns per
// gestire correttamente i bordi mensili (es. 31 gen + 1 mese = 28/29 feb) e
// parsiamo/formattiamo in orario LOCALE per evitare slittamenti di un giorno
// dovuti al fuso (new Date("yyyy-mm-dd") è UTC).

import { addWeeks, addMonths, addQuarters, addYears } from "date-fns";

export type RecurrenceFrequency = "weekly" | "monthly" | "quarterly" | "yearly";

/** Tetto di sicurezza: nessuna serie genera più di così tante occorrenze
 *  (protegge da input runaway, es. "entro il 2099" settimanale). */
export const MAX_OCCURRENCES = 120;

export function parseLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function fmtLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addByFreq(d: Date, freq: RecurrenceFrequency, n: number): Date {
  switch (freq) {
    case "weekly":
      return addWeeks(d, n);
    case "monthly":
      return addMonths(d, n);
    case "quarterly":
      return addQuarters(d, n);
    case "yearly":
      return addYears(d, n);
  }
}

/** Le `count` date (>=1) delle occorrenze a partire da `startDate` (inclusa),
 *  una ogni periodo `frequency`. Cap a MAX_OCCURRENCES. */
export function generateOccurrenceDates(
  startDate: string,
  frequency: RecurrenceFrequency,
  count: number
): string[] {
  const safe = Math.max(1, Math.min(Math.floor(count) || 1, MAX_OCCURRENCES));
  const base = parseLocal(startDate);
  const out: string[] = [];
  for (let i = 0; i < safe; i++) out.push(fmtLocal(addByFreq(base, frequency, i)));
  return out;
}

/** Numero di occorrenze da `startDate` (inclusa) fino a `endDate` (inclusa)
 *  con passo `frequency`. Sempre >=1 (la prima occorrenza è la data stessa).
 *  Se `endDate` precede `startDate` → 1. Cap a MAX_OCCURRENCES. */
export function countOccurrencesUntil(
  startDate: string,
  frequency: RecurrenceFrequency,
  endDate: string
): number {
  const base = parseLocal(startDate);
  const end = parseLocal(endDate);
  if (end.getTime() <= base.getTime()) return 1;
  let n = 1;
  while (n < MAX_OCCURRENCES) {
    if (addByFreq(base, frequency, n).getTime() > end.getTime()) break;
    n++;
  }
  return n;
}
