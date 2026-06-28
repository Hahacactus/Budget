// =============================================================================
// Rilevamento duplicati transazioni
// =============================================================================
// Definizione di "identico" — concordata con l'utente:
//   stessa data + stesso importo + stesso conto + stessa categoria +
//   stesso fornitore + stesso kind (entrata/uscita).
//
// Le note NON contano (uno spesso le edita dopo). I metadati operativi
// (id, createdAt, checked, receiptImage) non contano.
//
// Casi che vogliamo catturare:
//   - import dello stesso file 2 volte
//   - inserimento manuale + import dove c'è la stessa transazione
//   - 2 righe dello stesso file che sono duplicate tra loro
// =============================================================================

import type { Transaction, TransactionKind } from "./types";
import { formatMoney } from "./utils";

/** Subset di campi necessari a calcolare la chiave-duplicato.
 *  Compatibile sia con Transaction completa sia con i payload di insert. */
export interface DuplicateCandidate {
  date: string;
  amount: number;
  accountId: string;
  categoryId: string | null;
  vendorId: string | null;
  kind: TransactionKind;
}

/** Calcola la chiave univoca usata per identificare duplicati. Approssima
 *  l'importo a 2 cifre decimali per evitare false negative da float imprecisi
 *  (es. 19.999999 vs 20.00). */
export function duplicateKeyOf(tx: DuplicateCandidate): string {
  const amount = Number.isFinite(tx.amount) ? tx.amount.toFixed(2) : "0.00";
  return [
    tx.date,
    amount,
    tx.accountId,
    tx.categoryId ?? "__null__",
    tx.vendorId ?? "__null__",
    tx.kind,
  ].join("|");
}

/** Cerca tra le transazioni esistenti tutte quelle che combaciano col
 *  candidato. Ritorna array vuoto se nessuna. */
export function findDuplicateTransactions(
  candidate: DuplicateCandidate,
  existing: Transaction[]
): Transaction[] {
  const key = duplicateKeyOf(candidate);
  return existing.filter((t) => duplicateKeyOf(t) === key);
}

/** Risultato dell'analisi di una batch di candidati (es. file di import).
 *  Per ciascun candidato indica se è duplicato di una transazione esistente,
 *  duplicato di un'altra riga della stessa batch, o pulito. */
export interface BatchDuplicateAnalysis<T extends DuplicateCandidate> {
  /** Indice della batch → motivo del duplicato (null = riga pulita). */
  reasons: Array<{
    candidate: T;
    /** Lista di transazioni esistenti che combaciano (vuota se nessuna). */
    existingMatches: Transaction[];
    /** Indici di altre righe della stessa batch che combaciano (vuota se
     *  nessuna). Non include sé stesso. */
    batchMatches: number[];
  }>;
  /** Numero di candidati che hanno almeno UN match (esistente o intra-batch). */
  duplicateCount: number;
  /** Numero di candidati puliti (nessun match). */
  cleanCount: number;
}

/** Analizza una batch di candidati per duplicati esistenti E intra-batch.
 *  Utile per l'import: l'utente vede quanti dei suoi N record duplicano
 *  qualcosa che è già nel DB o all'interno del file stesso. */
export function analyzeBatchForDuplicates<T extends DuplicateCandidate>(
  candidates: T[],
  existing: Transaction[]
): BatchDuplicateAnalysis<T> {
  // Indicizzo le esistenti per chiave per O(1) lookup invece di O(N*M).
  const existingByKey = new Map<string, Transaction[]>();
  for (const t of existing) {
    const k = duplicateKeyOf(t);
    const list = existingByKey.get(k) ?? [];
    list.push(t);
    existingByKey.set(k, list);
  }
  // Indicizzo anche la batch per intra-duplicati.
  const batchKeys = candidates.map(duplicateKeyOf);
  const batchByKey = new Map<string, number[]>();
  batchKeys.forEach((k, i) => {
    const list = batchByKey.get(k) ?? [];
    list.push(i);
    batchByKey.set(k, list);
  });

  let duplicateCount = 0;
  const reasons = candidates.map((candidate, i) => {
    const key = batchKeys[i];
    const existingMatches = existingByKey.get(key) ?? [];
    const batchMatches = (batchByKey.get(key) ?? []).filter((idx) => idx !== i);
    const hasDup = existingMatches.length > 0 || batchMatches.length > 0;
    if (hasDup) duplicateCount++;
    return { candidate, existingMatches, batchMatches };
  });
  return {
    reasons,
    duplicateCount,
    cleanCount: candidates.length - duplicateCount,
  };
}

/** Helper UI: trasforma una transazione esistente in una stringa human-readable
 *  da mostrare nei dialog di conferma. */
export function describeTransaction(
  t: Transaction,
  vendorName?: string,
  categoryName?: string,
  accountName?: string
): string {
  const parts: string[] = [];
  parts.push(t.date);
  parts.push(`${t.kind === "income" ? "+" : "−"}${formatMoney(t.amount)}`);
  if (vendorName) parts.push(vendorName);
  if (categoryName) parts.push(`[${categoryName}]`);
  if (accountName) parts.push(`(${accountName})`);
  if (t.notes) parts.push(`— "${t.notes.slice(0, 40)}${t.notes.length > 40 ? "…" : ""}"`);
  return parts.join("  ·  ");
}
