// =============================================================================
// crypto-rows.ts — cosa si cifra, e come le righe entrano ed escono cifrate
// =============================================================================
// Sta FRA PostgREST e i mapper. I mapper (`supabase-mappers.ts`) restano
// funzioni pure sincrone; la cifratura è asincrona, e renderli async avrebbe
// significato riscrivere ogni `.map(fromTxRow)` di `supabase.ts` come
// `Promise.all`. Qui le righe si trasformano in un passaggio solo:
//
//   lettura:   PostgREST → decryptRows() → fromXRow()  → stato
//   scrittura: stato      → toXRow()      → encryptRow() → PostgREST
//
// COSA SI CIFRA — deciso l'8 agosto 2026: testi E IMPORTI.
// Il server sa CHE esiste un movimento e QUANDO. Non di quanto, non di chi,
// non perché.
//
// COSA RESTA IN CHIARO, per necessità e non per dimenticanza:
//   id, user_id, le FK  RLS e integrità referenziale
//   date, start_date    paginazione (`order by date desc`, cap 1000 righe)
//   created_at/updated_at  guardia LWW `fv_lww_guard`
//   kind, checked, planned, period, frequency, active
//                       valori da un insieme chiuso e minuscolo: cifrarli non
//                       nasconderebbe nulla (bastano due cifrati per dedurre
//                       quale è "expense") e romperebbe i `check` del DB
//   color, icon         estetica, nessuna informazione personale
//
// ⚠️ GLI IMPORTI NON HANNO UN VALORE DI RIPIEGO.
// Se un testo non si decifra, mostrarlo come segnaposto è brutto ma innocuo.
// Se un IMPORTO non si decifra, ogni ripiego è una bugia: uno zero silenzioso
// falserebbe saldi, budget e report senza che nessuno se ne accorga. Per questo
// una decifratura fallita **interrompe il caricamento** invece di produrre
// numeri plausibili e sbagliati. In un'app che conta soldi, "nessun dato" è
// sempre meglio di "dato sbagliato".
// =============================================================================

import {
  encryptText,
  decryptText,
  decryptTextAllowingPlain,
  isEncrypted,
} from "../crypto";

/** Tabelle che hanno almeno un campo cifrato. */
export type EncryptedTable =
  | "accounts"
  | "categories"
  | "vendors"
  | "transactions"
  | "budgets"
  | "recurring_rules"
  | "scan_memory"
  | "investment_portfolios"
  | "investment_assets"
  | "investment_transactions";

/** I campi TESTUALI cifrati, per tabella. */
const TEXT_FIELDS: Record<EncryptedTable, readonly string[]> = {
  // ⚠️ Nome e saldo iniziale di un conto usano la chiave DEL CONTO, non quella
  // personale: un membro che riceve un conto condiviso deve poterlo vedere, e
  // la chiave del conto è esattamente ciò che gli viene consegnato. Con la
  // chiave personale vedrebbe i movimenti senza sapere a quale conto
  // appartengono. `wrapped_key` non è in lista di proposito: è l'involucro che
  // si apre con la personale, e da lì viene tutto il resto.
  accounts: ["name"],
  categories: ["name"],
  vendors: ["name", "notes"],
  // `vendor` è il nome denormalizzato sulla riga: è ciò che permette a un
  // membro di un gruppo di leggere il fornitore senza avere la chiave
  // personale del proprietario (vedi `group_labels` per le categorie).
  transactions: ["vendor", "notes"],
  budgets: [],
  // `skipped_dates`: le occorrenze che l'utente ha eliminato o spostato.
  recurring_rules: ["vendor", "notes", "skipped_dates"],
  // L'impronta dell'esercente: identifica un negozio, quindi un luogo.
  scan_memory: ["fingerprint"],
  investment_portfolios: ["name", "note"],
  investment_assets: ["symbol", "name", "isin", "exchange"],
  investment_transactions: ["notes"],
};

/** I campi NUMERICI cifrati. Diventano testo nel database: i `check
 *  (amount >= 0)` e i tipi `numeric` cadono, perché il server non vede più un
 *  numero. */
const NUMERIC_FIELDS: Record<EncryptedTable, readonly string[]> = {
  accounts: ["initial_balance"],
  categories: [],
  vendors: [],
  transactions: ["amount"],
  budgets: ["amount"],
  recurring_rules: ["amount"],
  scan_memory: [],
  investment_portfolios: [],
  // `last_price` NON si cifra: è una quotazione pubblica, uguale per tutti, e
  // serve alla cache dei prezzi che non deve bumpare updatedAt.
  // ⚠️ `manual_price` SÌ, e per un pezzo è stato nel mucchio sbagliato: non è
  // un prezzo di borsa ma la valutazione che l'utente digita a mano per ciò
  // che una quotazione non ce l'ha — un fondo non quotato, dell'oro, una casa.
  // In `holdings.ts` scavalca il prezzo di mercato: è un dato suo, non del
  // mondo. La colonna è `text` (`supabase_e2ee_keys.sql`, in coda).
  investment_assets: ["manual_price"],
  investment_transactions: ["quantity", "price", "fees"],
};

// `object` e non `Record<string, unknown>`: le `interface` di TypeScript (TxRow,
// AccountRow…) non hanno index signature implicita e non sarebbero assegnabili
// a un Record. Dentro si lavora comunque su una copia indicizzabile.
type Row = Record<string, unknown>;

/** I campi cifrati di una tabella. Serve alla migrazione per sapere cosa
 *  guardare quando decide se una riga ha ancora lavoro da fare: senza,
 *  quell'elenco andrebbe duplicato altrove e le due copie divergerebbero. */
export function encryptedFieldsOf(table: EncryptedTable): readonly string[] {
  return [...TEXT_FIELDS[table], ...NUMERIC_FIELDS[table]];
}

/** Le tabelle in cui c'è davvero qualcosa da cifrare, nell'ordine in cui vanno
 *  migrate: i conti per primi, perché ogni riga che appartiene a un conto ha
 *  bisogno che la sua chiave esista già. */
export const MIGRATION_ORDER: readonly EncryptedTable[] = [
  "accounts",
  "investment_portfolios",
  "categories",
  "vendors",
  "transactions",
  "budgets",
  "recurring_rules",
  "scan_memory",
  "investment_assets",
  "investment_transactions",
];

/** Cifra i campi previsti. Chi chiama passa la chiave giusta per quella riga:
 *  la personale per ciò che non si condivide, quella del conto per i movimenti
 *  di un conto condiviso. */
export async function encryptRow<T extends object>(
  table: EncryptedTable,
  row: T,
  key: CryptoKey
): Promise<T> {
  const out: Row = { ...(row as Row) };
  for (const f of TEXT_FIELDS[table]) {
    const v = out[f];
    // `null` resta `null`: cifrare l'assenza di un valore creerebbe un
    // involucro dove il database si aspetta NULL, e le colonne nullable
    // perderebbero significato.
    if (typeof v === "string" && v !== "" && !isEncrypted(v)) {
      out[f] = await encryptText(v, key);
    }
  }
  for (const f of NUMERIC_FIELDS[table]) {
    const v = out[f];
    if (typeof v === "number") {
      out[f] = await encryptText(String(v), key);
    } else if (typeof v === "string" && v !== "" && !isEncrypted(v)) {
      // Già stringa (PostgREST restituisce i numeric come stringa): si cifra
      // il testo così com'è, senza passare da Number — un arrotondamento qui
      // sarebbe una perdita di denaro silenziosa.
      out[f] = await encryptText(v, key);
    }
  }
  return out as T;
}

/** Decifra i campi previsti.
 *
 *  In lettura un valore in chiaro **è un errore**: significa che qualcuno lo ha
 *  sostituito a un involucro, e mostrarlo per buono sarebbe accettare un dato
 *  iniettato dall'esterno.
 *
 *  `allowPlain` serve ai soli percorsi che incontrano legittimamente righe non
 *  ancora migrate — migrazione e spostamento fra conti — dove il dato è nostro
 *  e sta per essere cifrato. Vedi `decryptTextAllowingPlain`.
 *
 *  Un involucro che NON si apre fa lanciare: vedi la nota in testa al file. */
export async function decryptRow<T extends object>(
  table: EncryptedTable,
  row: T,
  key: CryptoKey,
  allowPlain = false
): Promise<T> {
  const out: Row = { ...(row as Row) };
  const open = allowPlain ? decryptTextAllowingPlain : decryptText;
  for (const f of [...TEXT_FIELDS[table], ...NUMERIC_FIELDS[table]]) {
    const v = out[f];
    if (typeof v === "string" && v !== "") {
      out[f] = await failLoudly(table, f, () => open(v, key));
    }
  }
  return out as T;
}

/** Quante righe alla volta si danno in pasto a WebCrypto.
 *
 *  ⚠️ NON è un'ottimizzazione, è ciò che tiene in piedi il processo.
 *  `Promise.all` su tutte le righe metteva in volo TUTTE le operazioni
 *  crittografiche insieme: 2227 movimenti × 3 campi cifrati = ~6.700 decifrature
 *  contemporanee, moltiplicate per le dieci tabelle che `load()` apre in
 *  parallelo. Su desktop passa; su un telefono il processo del WebView viene
 *  ucciso dal sistema — e il JavaScript non può intercettare la propria morte:
 *  l'app si chiude e basta, senza un errore, senza niente nei log della app.
 *
 *  A lotti non si perde nulla in velocità: WebCrypto non va più veloce se gli
 *  si consegnano seimila richieste invece di duecento, perché il parallelismo
 *  vero è limitato dai core, non dalle promise in coda.
 *
 *  200 come i lotti della migrazione e degli insert in blocco. */
export const CRYPTO_BATCH = 200;

/** `Promise.all` a lotti. L'ORDINE è quello di partenza — dentro un lotto lo
 *  garantisce `Promise.all`, fra i lotti la concatenazione: le righe decifrate
 *  devono restare appaiate a quelle in ingresso, o si scambiano i movimenti. */
async function inBatches<T, R>(
  items: readonly T[],
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length <= CRYPTO_BATCH) return Promise.all(items.map(fn));
  const out: R[] = [];
  for (let i = 0; i < items.length; i += CRYPTO_BATCH) {
    out.push(...(await Promise.all(items.slice(i, i + CRYPTO_BATCH).map(fn))));
  }
  return out;
}

export async function decryptRows<T extends object>(
  table: EncryptedTable,
  rows: T[],
  key: CryptoKey
): Promise<T[]> {
  return inBatches(rows, (r) => decryptRow(table, r, key));
}

export async function encryptRows<T extends object>(
  table: EncryptedTable,
  rows: T[],
  key: CryptoKey
): Promise<T[]> {
  return inBatches(rows, (r) => encryptRow(table, r, key));
}

/** Lo stesso lavoro a lotti, per chi sceglie la chiave riga per riga (i
 *  movimenti, che usano quella del loro conto). Esportata perché il punto in
 *  cui si decide la chiave sta in `supabase.ts`, ma il tetto deve restare uno
 *  solo: due limiti diversi in due file divergono al primo che li tocca. */
export async function mapRowsInBatches<T, R>(
  rows: readonly T[],
  fn: (row: T) => Promise<R>
): Promise<R[]> {
  return inBatches(rows, fn);
}

/** Trasforma il fallimento crittografico in un errore che dice DOVE è
 *  successo. Senza, l'utente vedrebbe "OperationError" — il messaggio che
 *  WebCrypto dà per qualunque cosa vada storta — e nessuno saprebbe da dove
 *  partire. */
async function failLoudly<T>(
  table: string,
  field: string,
  fn: () => Promise<T>
): Promise<T> {
  try {
    return await fn();
  } catch {
    throw new Error(
      `Impossibile decifrare ${table}.${field}: chiave sbagliata o dato danneggiato. ` +
        `Il caricamento è stato interrotto per non mostrare importi errati.`
    );
  }
}

/** Le chiavi non sono disponibili, ma le righe sono cifrate.
 *
 *  Una classe a parte e non un `Error` qualunque perche' l'interfaccia deve
 *  poterlo RICONOSCERE: e' l'unico errore di caricamento a cui l'utente puo'
 *  rimediare da solo, e merita una schermata che lo dica invece del solito
 *  "si e' verificato un errore". */
export class KeysLockedError extends Error {
  constructor() {
    super("I dati sono cifrati e la chiave non e' disponibile su questo dispositivo");
    this.name = "KeysLockedError";
  }
}

/** Le righe sono gia' cifrate? Basta trovarne UNA.
 *
 *  ⚠️ Serve a non far passare il cifrato per un dato buono. Senza chiavi le
 *  righe uscivano intatte — voluto, ed e' cio' che permette a un account non
 *  ancora migrato di funzionare in chiaro — ma se sono CIFRATE, restituirle
 *  intatte significa consegnare all'app stringhe `fvenc1:` al posto degli
 *  importi: saldi a NaN, grafici vuoti e nessuna spiegazione. Verificato l'8
 *  agosto: l'app sembrava rotta e non c'era modo di capire perche'. */
export function looksEncrypted(
  table: EncryptedTable,
  rows: readonly object[]
): boolean {
  const fields = encryptedFieldsOf(table);
  return rows.some((r) =>
    fields.some((f) => {
      const v = (r as Record<string, unknown>)[f];
      return typeof v === "string" && isEncrypted(v);
    })
  );
}

/** Decifra provando PIU' chiavi, nell'ordine, e tenendo la prima che apre.
 *
 *  Serve perche' durante la migrazione una riga puo' essere finita sotto una
 *  chiave diversa da quella che le spetta: e' successo davvero l'8 agosto —
 *  movimenti cifrati con la chiave personale invece che con quella del conto,
 *  perche' il portachiavi non era ancora popolato. Al caricamento successivo
 *  la chiave "giusta" non li apriva e `load()` si interrompeva, lasciando
 *  l'utente davanti a un'app vuota.
 *
 *  Non e' un buco: tutte le chiavi passate qui appartengono allo stesso utente,
 *  che ha gia' il diritto di leggere quella riga. E' solo tolleranza verso uno
 *  stato transitorio che la migrazione poi normalizza.
 *
 *  Se NESSUNA chiave apre, si rilancia: un importo che non si decifra non deve
 *  diventare uno zero silenzioso. */
export async function decryptRowTryKeys<T extends object>(
  table: EncryptedTable,
  row: T,
  keys: readonly CryptoKey[],
  allowPlain = false
): Promise<T> {
  let last: unknown;
  for (const key of keys) {
    try {
      return await decryptRow(table, row, key, allowPlain);
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error(`Nessuna chiave apre ${table}`);
}
