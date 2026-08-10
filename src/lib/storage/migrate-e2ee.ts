// =============================================================================
// migrate-e2ee.ts — accendere la cifratura sui dati che esistono già
// =============================================================================
// È l'operazione che trasforma 4482 movimenti in chiaro in 4482 movimenti
// cifrati. Se va storta non produce un errore: produce dati illeggibili per
// sempre. Da qui le tre proprietà su cui è costruita.
//
//   IDEMPOTENTE   rieseguirla non fa danni. `encryptRow` salta i valori già
//                 cifrati (`isEncrypted`), quindi una riga già passata resta
//                 com'è. Nessun contatore da tenere, nessuno stato da
//                 ricordare fra un tentativo e l'altro.
//   RIPRENDIBILE  a lotti. Un'interruzione — rete che cade, app chiusa,
//                 batteria finita — lascia una parte cifrata e una in chiaro,
//                 ed è una situazione LEGITTIMA: `decryptText` fa passare il
//                 chiaro, quindi l'app continua a funzionare e la ripresa
//                 finisce il lavoro.
//   VERIFICATA    ogni lotto viene riletto e ridecifrato PRIMA di considerarlo
//                 fatto. Scrivere e sperare non è accettabile qui.
//
// ⚠️ GIRA SUL CLIENT, e non può essere altrimenti: le chiavi non lasciano il
// dispositivo, quindi il server non ha modo di cifrare per conto nostro. Non
// esiste una versione SQL di questo file.
//
// L'ordine conta: prima le chiavi dei conti (senza, i movimenti non saprebbero
// con cosa cifrarsi), poi tutto il resto.
// =============================================================================

import { encryptRow, decryptRow, type EncryptedTable } from "./crypto-rows";
import { isEncrypted } from "../crypto";

/** Quante righe per lotto. 200 come i bulk insert esistenti: sotto, i
 *  round-trip dominano; sopra, un'interruzione butta via più lavoro e il
 *  payload PostgREST comincia a pesare. */
export const MIGRATION_BATCH = 200;

export type MigrationProgress = {
  table: EncryptedTable;
  done: number;
  total: number;
};

/** Le righe che hanno ancora almeno un campo in chiaro. Serve a sapere se
 *  c'è lavoro da fare senza toccare niente, e a mostrare un avanzamento
 *  onesto invece di una barra che riparte da zero a ogni ripresa. */
export function needsMigration(
  table: EncryptedTable,
  rows: readonly Record<string, unknown>[],
  fields: readonly string[]
): Record<string, unknown>[] {
  return rows.filter((r) =>
    fields.some((f) => {
      const v = r[f];
      return (typeof v === "string" && v !== "" && !isEncrypted(v)) || typeof v === "number";
    })
  );
}

/** Cifra un lotto e ne verifica la reversibilità PRIMA di restituirlo.
 *
 *  La verifica non è paranoia: cifrare con una chiave sbagliata produce un
 *  risultato perfettamente valido che semplicemente non si riaprirà mai. Qui
 *  l'errore emerge subito, sul primo lotto, quando i dati originali sono
 *  ancora in chiaro nel database e non si è perso niente. */
export async function encryptBatchVerified<T extends object>(
  table: EncryptedTable,
  rows: T[],
  key: CryptoKey
): Promise<T[]> {
  const out: T[] = [];
  for (const row of rows) {
    // Si confrontano le due forme IN CHIARO, non l'ingresso con l'uscita.
    // Alla ripresa dopo un'interruzione l'ingresso è già cifrato: paragonarlo
    // al risultato decifrato darebbe sempre "diverso" e fermerebbe una
    // migrazione perfettamente sana. Su una riga ancora in chiaro
    // `decryptRow` è un passaggio a vuoto, quindi il confronto resta quello
    // che serve: il valore originale contro quello che si riotterrà domani.
    // `allowPlain`: qui la riga è quasi sempre ANCORA IN CHIARO — è il punto
    // del programma in cui è normale, ed è l'unico. In lettura un valore in
    // chiaro è invece un errore, perché sarebbe un dato iniettato dal server.
    const before = await decryptRow(table, row, key, true);
    const enc = await encryptRow(table, row, key);
    const after = await decryptRow(table, enc, key, true);
    assertSameValues(table, before, after);
    out.push(enc);
  }
  return out;
}

/** Confronta originale e ri-decifrato. I numeri tornano come STRINGA — è
 *  voluto, l'importo non passa mai da `Number` per non arrotondare — quindi il
 *  confronto normalizza entrambi a stringa invece di pretendere lo stesso
 *  tipo. Un `47.30` che tornasse `47.3` sarebbe comunque lo stesso denaro; un
 *  `47.30` che tornasse `4.73` no, ed è quello che questa funzione cerca. */
function assertSameValues(table: string, before: object, after: object): void {
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  for (const k of Object.keys(a)) {
    const x = a[k];
    const y = b[k];
    if (x === null || x === undefined) {
      if (y !== x) {
        throw new Error(`Migrazione ${table}: il campo ${k} non è più ${String(x)}`);
      }
      continue;
    }
    if (typeof x === "number" || typeof x === "string") {
      if (String(x) !== String(y)) {
        throw new Error(
          `Migrazione ${table}: il campo ${k} non torna dopo la cifratura ` +
            `(${String(x)} → ${String(y)}). Interrotto senza scrivere niente.`
        );
      }
      continue;
    }
    // booleani, oggetti annidati: non vengono toccati, devono restare identici.
    if (JSON.stringify(x) !== JSON.stringify(y)) {
      throw new Error(`Migrazione ${table}: il campo ${k} è stato alterato`);
    }
  }
}

/** Divide in lotti. Separata per poterla provare da sola: un fuori-di-uno qui
 *  significherebbe righe saltate, cioè dati che restano in chiaro per sempre
 *  senza che nessuno se ne accorga. */
export function chunk<T>(items: readonly T[], size = MIGRATION_BATCH): T[][] {
  if (size <= 0) throw new Error("Dimensione del lotto non valida");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
