// =============================================================================
// recurring-materialize.ts — scrivere i movimenti che i ricorrenti devono già
// aver prodotto. Il QUANDO lo decide recurring-rules.ts (puro); qui c'è il
// caricamento e la scrittura. Testato da scripts/test-recurring-materialize.sh.
// =============================================================================

import { v4 as uuid } from "uuid";
import { pendingWork } from "./recurring-rules";
import type { AppState, Repository, Transaction } from "./types";

/** Crea i movimenti che i ricorrenti dovevano già aver prodotto.
 *
 *  Gira all'avvio, a ogni `refresh()` dello store e quando si crea o modifica
 *  un ricorrente: non esiste un server a fare da sveglia, e il momento in cui
 *  l'utente guarda l'app è l'unico in cui il movimento deve esserci.
 *
 *  Non produce mai date future — quello lo garantisce `dueDates` — quindi
 *  non possono più esistere righe "previste" che sporcano un saldo.
 *
 *  Se la scrittura fallisce si prosegue con i dati caricati: peggio di un
 *  movimento in ritardo c'è solo un'app che non si apre. Al giro dopo si
 *  riprova, e siccome il calcolo parte da ciò che esiste davvero, ripetere
 *  non duplica nulla. Due generazioni che partono dallo STESSO stato invece
 *  calcolano le stesse occorrenze: lì la rete è l'unicità (series_id, date),
 *  che nel cloud è un indice e in locale la fa LocalRepository. */
export async function materializeDue(
  repo: Repository,
  data: AppState
): Promise<AppState> {
  const work = pendingWork(data.recurringRules, data.transactions);
  if (work.length === 0) return data;
  const now = new Date().toISOString();
  const created: Transaction[] = work.map((w) => ({
    id: uuid(),
    date: w.date,
    kind: w.kind,
    accountId: w.accountId,
    categoryId: w.categoryId,
    vendorId: w.vendorId,
    vendor: w.vendor,
    amount: w.amount,
    notes: w.notes,
    checked: false,
    // NON pianificato: nasce il giorno in cui è realmente dovuto, quindi è
    // un movimento reale a tutti gli effetti.
    planned: false,
    seriesId: w.ruleId,
    createdAt: now,
    updatedAt: now,
  }));
  try {
    const saved = await repo.bulkInsertTransactions(created);
    // Meno righe salvate che proposte: un'altra generazione le aveva già
    // scritte e il repository ha scartato le copie. Si mostra ciò che è
    // salvato — un id che non esiste su disco è un movimento che non si
    // riesce né a modificare né a eliminare.
    if (saved.length < created.length) return await repo.load();
    return { ...data, transactions: [...created, ...data.transactions] };
  } catch (e) {
    console.error("[recurring] generazione occorrenze fallita:", e);
    return data;
  }
}
