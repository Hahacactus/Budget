// =============================================================================
// recurring-series.ts — dalle righe alle SERIE ricorrenti.
// =============================================================================
// Le occorrenze di un movimento ricorrente sono MATERIALIZZATE: alla creazione
// vengono scritte N righe vere, tutte con lo stesso `seriesId`. Non esiste
// un'entità "regola" salvata da nessuna parte — la serie è solo l'insieme delle
// righe che condividono quell'id.
//
// Conseguenze, che governano tutta la UI dei ricorrenti:
//  - la cadenza NON è memorizzata: si deduce dalla distanza fra le occorrenze;
//  - "interrompere da qui in poi" = cancellare le occorrenze ancora future
//    (quelle passate sono movimenti realmente avvenuti e restano);
//  - una serie senza occorrenze future NON prosegue, punto: non c'è nessun
//    meccanismo che possa generarne altre a sorpresa.
//
// Puro e senza side-effect: testato da scripts/test-recurring-series.ts.

import type { Transaction } from "./types";
import type { RecurrenceFrequency } from "./recurrence";
import { isPending, todayISO } from "./analytics/pending";

/** Distanza in giorni fra due date `yyyy-mm-dd`, in orario locale (come
 *  recurrence.ts: `new Date("yyyy-mm-dd")` sarebbe UTC e slitterebbe). */
function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const da = new Date(ay ?? 1970, (am ?? 1) - 1, ad ?? 1);
  const db = new Date(by ?? 1970, (bm ?? 1) - 1, bd ?? 1);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

/** Cadenza dedotta dalla distanza MINIMA fra occorrenze consecutive. Il minimo
 *  e non la media: se l'utente cancella un'occorrenza in mezzo il buco raddoppia
 *  e la media mentirebbe, mentre il passo più corto resta quello vero. */
export function inferFrequency(datesAsc: string[]): RecurrenceFrequency | null {
  if (datesAsc.length < 2) return null;
  let min = Infinity;
  for (let i = 1; i < datesAsc.length; i++) {
    const d = daysBetween(datesAsc[i - 1]!, datesAsc[i]!);
    if (d > 0 && d < min) min = d;
  }
  if (min === Infinity) return null;
  if (min >= 5 && min <= 10) return "weekly";
  if (min >= 25 && min <= 35) return "monthly";
  if (min >= 80 && min <= 100) return "quarterly";
  if (min >= 350 && min <= 380) return "yearly";
  return null; // cadenza irriconoscibile (righe modificate a mano)
}

export interface RecurringSeries {
  /** `seriesId` condiviso da tutte le occorrenze. */
  id: string;
  /** Occorrenze ordinate per data crescente. */
  items: Transaction[];
  frequency: RecurrenceFrequency | null;
  firstDate: string;
  lastDate: string;
  /** Data della prossima occorrenza ancora da arrivare, null se interrotta. */
  nextDate: string | null;
  pendingCount: number;
  realizedCount: number;
  /** false = nessuna occorrenza futura → la serie NON prosegue più. */
  active: boolean;
  // --- informazioni condivise (dall'occorrenza più recente) ---
  kind: Transaction["kind"];
  amount: number;
  accountId: string;
  categoryId: string | null;
  vendorId: string | null;
  vendor: string;
  notes: string;
  /** true se le occorrenze non hanno tutte lo stesso importo (qualcuna è stata
   *  modificata singolarmente): la UI mostra "importo variabile". */
  mixedAmount: boolean;
}

/** Raggruppa i movimenti in serie ricorrenti. Ordina le serie mettendo per
 *  prime quelle ATTIVE con la prossima occorrenza più vicina — è ciò che
 *  interessa davvero: cosa sta per arrivare. Le interrotte finiscono in fondo,
 *  dalla più recente. */
export function buildRecurringSeries(
  transactions: Transaction[],
  today: string = todayISO()
): RecurringSeries[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) {
    if (!t.seriesId) continue;
    const g = groups.get(t.seriesId);
    if (g) g.push(t);
    else groups.set(t.seriesId, [t]);
  }

  const out: RecurringSeries[] = [];
  for (const [id, raw] of groups) {
    const items = [...raw].sort((a, b) => a.date.localeCompare(b.date));
    const dates = items.map((t) => t.date);
    const pending = items.filter((t) => isPending(t, today));
    // "Informazioni della serie" = quelle dell'occorrenza più recente: se
    // l'utente ha modificato la serie, le ultime righe portano i valori nuovi.
    const ref = items[items.length - 1]!;
    out.push({
      id,
      items,
      frequency: inferFrequency(dates),
      firstDate: dates[0]!,
      lastDate: dates[dates.length - 1]!,
      nextDate: pending[0]?.date ?? null,
      pendingCount: pending.length,
      realizedCount: items.length - pending.length,
      active: pending.length > 0,
      kind: ref.kind,
      amount: ref.amount,
      accountId: ref.accountId,
      categoryId: ref.categoryId ?? null,
      vendorId: ref.vendorId ?? null,
      vendor: ref.vendor ?? "",
      notes: ref.notes ?? "",
      mixedAmount: items.some((t) => t.amount !== ref.amount),
    });
  }

  return out.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.active) return a.nextDate!.localeCompare(b.nextDate!); // più vicina prima
    return b.lastDate.localeCompare(a.lastDate); // interrotte: più recente prima
  });
}
