// =============================================================================
// pending.ts — "reale alla data" senza cron per i movimenti pianificati.
// =============================================================================
// Un movimento pianificato (`planned: true`) con data NEL FUTURO è "in attesa"
// (pending / previsto). Appena la sua data arriva (date <= oggi) conta
// AUTOMATICAMENTE come reale, senza alcun job lato server: la distinzione è
// puramente data-driven e ricalcolata ad ogni render.
//
// Conseguenze:
//  - tutti i calcoli "attuali" (saldo, speso, donut, budget, cashflow, top
//    vendor) usano `isRealized` per ESCLUDERE i soli pending futuri.
//  - il "previsto" è l'aggregazione dei `isPending`.

// Import relativo come tutti gli altri moduli di analytics/: l'alias "@/" non
// è risolvibile quando il modulo viene compilato da solo per le fixture.
import type { Transaction } from "../types";

/** Data odierna in formato ISO `yyyy-mm-dd` (locale del dispositivo). Usata per
 *  confrontare con `transaction.date` (anch'essa `yyyy-mm-dd`). */
export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** True = movimento pianificato la cui data è ANCORA nel futuro (> oggi).
 *  Solo questi sono "previsti"; tutto il resto è reale. */
export function isPending(t: Transaction, today: string = todayISO()): boolean {
  return !!t.planned && t.date > today;
}

/** True = movimento che conta come REALE: o non è pianificato, oppure è
 *  pianificato ma la sua data è già arrivata (<= oggi). Complemento di
 *  `isPending`. */
export function isRealized(t: Transaction, today: string = todayISO()): boolean {
  return !isPending(t, today);
}

/** True se il movimento è la CASSA di un'operazione di investimento. Questi
 *  movimenti incidono sul saldo del conto ma vanno ESCLUSI dalle analisi di
 *  spesa/budget/categoria (sono trasferimenti verso un asset, non consumo). */
export function isInvestmentCash(t: Transaction): boolean {
  return Boolean(t.investmentTxId);
}
