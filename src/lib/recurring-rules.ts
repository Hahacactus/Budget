// =============================================================================
// recurring-rules.ts — quando un ricorrente deve creare il suo movimento.
// =============================================================================
// Un ricorrente è una REGOLA. Il movimento nasce solo quando la sua data arriva:
// non esistono righe future, quindi non esiste un "saldo previsto" che si
// confonde col saldo vero.
//
// Il motore è STATELESS di proposito. Non c'è nessun campo "prossima data" da
// tenere aggiornato: le occorrenze mancanti si deducono confrontando le date
// che la cadenza produce con quelle già presenti fra i movimenti. Ne segue che:
//   * generare due volte non crea doppioni (è idempotente per costruzione);
//   * due dispositivi non si contendono la scrittura di un contatore;
//   * riaprire l'app dopo mesi recupera da sé tutte le occorrenze arretrate.
//
// Puro e senza side-effect: testato da scripts/test-recurring-rules.sh.

// Le date si calcolano come nel form (recurrence.ts): stesse funzioni, così
// l'anteprima e i movimenti generati non possono divergere.
import { addByFreq, fmtLocal, parseLocal } from "./recurrence";
import type { RecurringRule, Transaction } from "./types";
import { todayISO } from "./analytics/pending";

/** Tetto per singola passata di generazione. Una regola settimanale ferma da 5
 *  anni produrrebbe 260 movimenti in un colpo: meglio recuperarne un blocco per
 *  volta che bloccare l'avvio dell'app. Al giro dopo si riparte da dove si era
 *  arrivati (il motore è stateless, non serve ricordarsi nulla). */
export const MAX_CATCHUP_PER_RUN = 60;

/** Quante occorrenze future al massimo si guardano avanti per le previsioni. */
const MAX_FORECAST = 24;

/** La n-esima occorrenza (0 = la prima). Sempre calcolata dalla data di
 *  partenza, mai dalla precedente: partendo dal 31 gennaio si ottiene
 *  31/1 → 28/2 → 31/3, e non 31/1 → 28/2 → 28/3 come farebbe un accumulo. */
export function occurrenceAt(rule: RecurringRule, n: number): string {
  return fmtLocal(addByFreq(parseLocal(rule.startDate), rule.frequency, n));
}

/** Le date che la regola deve avere già prodotto e che ancora mancano.
 *  `existingDates` = le date dei movimenti già generati da QUESTA regola. */
export function dueDates(
  rule: RecurringRule,
  existingDates: ReadonlySet<string>,
  today: string = todayISO()
): string[] {
  if (!rule.active) return [];
  // Il limite superiore è oggi, o la fine se è già passata. Un ricorrente non
  // anticipa mai: è tutto il senso di questa versione.
  const limit = rule.endDate && rule.endDate < today ? rule.endDate : today;
  if (rule.startDate > limit) return [];

  const skipped = new Set(rule.skippedDates ?? []);
  const out: string[] = [];
  for (let n = 0; out.length < MAX_CATCHUP_PER_RUN; n++) {
    const date = occurrenceAt(rule, n);
    if (date > limit) break;
    // Una data saltata è stata eliminata o spostata dall'utente: mancare è
    // giusto, ricrearla è il bug.
    if (!existingDates.has(date) && !skipped.has(date)) out.push(date);
    // Guardia anti-ciclo: con una cadenza valida la data cresce sempre, ma se
    // per qualsiasi motivo non crescesse si uscirebbe comunque.
    if (n > 5000) break;
  }
  return out;
}

/** Le prossime occorrenze ancora da arrivare, entro `to` incluso. Serve alle
 *  previsioni ("In arrivo"): si calcolano, NON si scrivono. */
export function upcomingDates(
  rule: RecurringRule,
  to: string,
  today: string = todayISO()
): string[] {
  if (!rule.active) return [];
  const limit = rule.endDate && rule.endDate < to ? rule.endDate : to;
  const out: string[] = [];
  for (let n = 0; out.length < MAX_FORECAST; n++) {
    const date = occurrenceAt(rule, n);
    if (date > limit) break;
    if (date > today && !rule.skippedDates?.includes(date)) out.push(date);
    if (n > 5000) break;
  }
  return out;
}

/** La regola con `dates` fra le date da non ricreare, o null se c'erano già
 *  tutte (niente da scrivere). Va salvata PRIMA di eliminare o spostare le
 *  occorrenze: un caricamento che cade in mezzo le ricreerebbe. */
export function withSkippedDates(
  rule: RecurringRule,
  dates: readonly string[]
): RecurringRule | null {
  const set = new Set(rule.skippedDates ?? []);
  const before = set.size;
  for (const d of dates) set.add(d);
  if (set.size === before) return null;
  return { ...rule, skippedDates: Array.from(set).sort() };
}

/** Data della prossima occorrenza attesa, o null se il ricorrente è interrotto
 *  o ha finito il suo corso. */
export function nextOccurrence(
  rule: RecurringRule,
  today: string = todayISO()
): string | null {
  if (!rule.active) return null;
  for (let n = 0; n <= 5000; n++) {
    const date = occurrenceAt(rule, n);
    if (rule.endDate && date > rule.endDate) return null;
    if (date > today) return date;
  }
  return null;
}

/** Stato mostrato all'utente. "finished" = attivo ma arrivato alla fine
 *  prevista; "stopped" = interrotto a mano. Sono cose diverse e vanno dette in
 *  modo diverso, sennò non si capisce perché non arriva più niente. */
export type RuleStatus = "active" | "stopped" | "finished";

export function ruleStatus(
  rule: RecurringRule,
  today: string = todayISO()
): RuleStatus {
  if (!rule.active) return "stopped";
  return nextOccurrence(rule, today) ? "active" : "finished";
}

/** I movimenti già generati da una regola, dal più vecchio al più recente. */
export function generatedFor(
  rule: RecurringRule,
  transactions: Transaction[]
): Transaction[] {
  return transactions
    .filter((t) => t.seriesId === rule.id)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Tutto il lavoro di generazione arretrata, per tutte le regole. Ritorna gli
 *  input pronti per la bulk-insert (una sola scrittura, non N). */
export function pendingWork(
  rules: RecurringRule[],
  transactions: Transaction[],
  today: string = todayISO()
): Array<{
  ruleId: string;
  date: string;
  kind: RecurringRule["kind"];
  accountId: string;
  categoryId: string | null;
  vendorId: string | null;
  vendor: string;
  amount: number;
  notes: string;
}> {
  // Un solo passaggio sui movimenti: con migliaia di righe e diverse regole,
  // un filter per regola sarebbe un prodotto fra le due dimensioni.
  const datesByRule = new Map<string, Set<string>>();
  for (const t of transactions) {
    if (!t.seriesId) continue;
    const set = datesByRule.get(t.seriesId);
    if (set) set.add(t.date);
    else datesByRule.set(t.seriesId, new Set([t.date]));
  }

  const out: ReturnType<typeof pendingWork> = [];
  for (const rule of rules) {
    const existing = datesByRule.get(rule.id) ?? new Set<string>();
    for (const date of dueDates(rule, existing, today)) {
      out.push({
        ruleId: rule.id,
        date,
        kind: rule.kind,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        vendorId: rule.vendorId,
        vendor: rule.vendor,
        amount: rule.amount,
        notes: rule.notes,
      });
    }
  }
  return out;
}
