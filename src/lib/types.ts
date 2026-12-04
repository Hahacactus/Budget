import type { RecurrenceFrequency } from "./recurrence";

export type TransactionKind = "income" | "expense";

export type InvestmentSide = "buy" | "sell";

export interface Portfolio {
  id: string;
  name: string;
  note?: string | null;
  /** Colore hex del portafoglio (accento UI). null = colore derivato dall'id. */
  color?: string | null;
  createdAt: string;
  /** Ora dell'ultima modifica (ISO). Guida la LWW per-riga del sync
   *  multi-dispositivo: vince la modifica con updatedAt più recente. */
  updatedAt: string;
}

export interface InvestmentAsset {
  id: string;
  /** Ticker Yahoo, es. "AAPL", "BTC-USD", "SLVR.MI". */
  symbol: string;
  name: string;
  /** quoteType Yahoo: EQUITY | ETF | CRYPTOCURRENCY | CURRENCY | FUTURE | ... */
  assetType?: string | null;
  /** Valuta nativa di quotazione, es. "USD". */
  currency: string;
  exchange?: string | null;
  /** Ultimo prezzo live noto (cache/fallback quando Yahoo è giù). */
  lastPrice?: number | null;
  lastPriceAt?: string | null;
  /** Override manuale del prezzo (fallback esplicito, ha priorità). */
  manualPrice?: number | null;
  manualPriceAt?: string | null;
  /** ISIN (codice univoco internazionale). Abilita prezzo+grafico via justETF
   *  per i titoli europei (dove Twelve Data free non copre lo storico). */
  isin?: string | null;
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

export interface InvestmentTransaction {
  id: string;
  portfolioId: string;
  assetId: string;
  side: InvestmentSide;
  date: string; // ISO yyyy-mm-dd
  quantity: number;
  price: number; // valuta nativa dell'asset
  fees: number; // valuta nativa dell'asset
  /** Cambio nativa → valuta base (unità base per 1 unità nativa). 1 = stessa valuta. */
  fxRate: number;
  accountId: string; // conto cassa del movimento collegato
  categoryId: string | null;
  vendorId: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  color: string; // hex (#RRGGBB) — guida il theming dinamico dell'UI
  initialBalance: number; // saldo iniziale, default 0
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  kind: TransactionKind;
  /** Categoria padre. null = top-level. Massimo 1 livello di nesting:
   *  una sotto-categoria non può avere a sua volta sotto-categorie. */
  parentId?: string | null;
  color?: string | null;
  icon?: string | null;
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  color?: string | null;
  /** Chiave icona Lucide (vedi src/lib/icons.ts). null = nessuna icona. */
  icon?: string | null;
  notes?: string | null;
  /** True per il fornitore di sistema "Sconosciuto" (non eliminabile / non
   *  rinominabile). Tutti i movimenti senza fornitore esplicito vengono
   *  collegati a quello, così abbiamo sempre `vendorId` valorizzato. */
  isSystem?: boolean;
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

export interface Transaction {
  id: string;
  date: string; // ISO date (yyyy-mm-dd)
  kind: TransactionKind;
  accountId: string;
  categoryId: string | null;
  /** Foreign key alla tabella vendors. È sempre valorizzato dopo la
   *  migrazione (i movimenti senza fornitore esplicito sono collegati al
   *  vendor di sistema "Sconosciuto"). null è ammesso solo per stati
   *  intermedi (es. backfill in corso). */
  vendorId: string | null;
  /** Nome denormalizzato del fornitore: lo manteniamo per export e
   *  retrocompatibilità con i record storici. È sempre la copia del
   *  `vendors[id=vendorId].name` al momento del salvataggio. */
  vendor: string;
  amount: number; // always positive; sign derived from kind
  notes?: string | null;
  checked: boolean;
  receiptImage?: string | null; // dataURL or storage URL
  /** True = movimento PIANIFICATO (data futura). Un pianificato con `date`
   *  <= oggi conta AUTOMATICAMENTE come reale (vedi isPending/isRealized in
   *  src/lib/analytics/pending.ts): niente cron, la realizzazione è
   *  data-driven. Default/undefined = false (movimento reale). */
  planned?: boolean;
  /** Raggruppa le occorrenze di una ricorrenza: le occorrenze generate da una
   *  stessa serie condividono questo id. null/undefined = movimento singolo
   *  (non ricorrente). */
  seriesId?: string | null;
  /** Se valorizzato, questo movimento è la CASSA di un'operazione di
   *  investimento (link a investment_transactions.id). La sua presenza lo
   *  esclude dalle analisi di spesa/budget (vedi analytics) ma NON dal saldo
   *  del conto. Default/undefined = movimento normale. */
  investmentTxId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BudgetPeriod = "monthly" | "quarterly" | "yearly";

export interface BudgetEntry {
  id: string;
  /** Chiave del periodo, formato dipende da `period`:
   *   - monthly:   "2026-04"
   *   - quarterly: "2026-Q2"
   *   - yearly:    "2026"
   *  Manteniamo il nome storico `monthKey` per retrocompatibilità con la
   *  tabella SQL esistente (colonna `month_key`). */
  monthKey: string;
  /** Tipo di periodo del budget. Default "monthly" per retrocompatibilità con
   *  budget esistenti che non avevano questo campo. */
  period: BudgetPeriod;
  /** null = budget COMPLESSIVO (vale per tutti i conti). Stringa = budget
   *  legato a quello specifico conto. Il calcolo "speso vs budget" somma le
   *  spese di tutti i conti quando accountId è null. */
  accountId: string | null;
  categoryId: string;
  amount: number;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

/** Memoria di APPRENDIMENTO della scansione scontrini: associa l'impronta di
 *  un esercente (`piva:<11 cifre>` o `name:<nome normalizzato>`, vedi
 *  src/lib/ocr/suggest.ts) alle scelte fatte dall'utente all'ultimo
 *  salvataggio (fornitore, categoria, conto). Ogni salvataggio sovrascrive:
 *  una correzione "insegna" all'app come classificare il prossimo scontrino
 *  dello stesso esercente. */
export interface ScanMemory {
  id: string;
  fingerprint: string;
  /** null = campo non appreso (o entità eliminata nel frattempo — le FK sono
   *  ON DELETE SET NULL; in modalità locale la pulizia è replicata a mano). */
  vendorId: string | null;
  categoryId: string | null;
  accountId: string | null;
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

/** Un movimento ricorrente. È una REGOLA, non un elenco di righe: il movimento
 *  viene creato solo quando la sua data arriva (vedi lib/recurring-rules.ts).
 *  Così non esistono righe future e i saldi hanno un solo valore possibile. */
export interface RecurringRule {
  id: string;
  kind: TransactionKind;
  accountId: string;
  categoryId: string | null;
  vendorId: string | null;
  /** Nome fornitore denormalizzato, come su Transaction. */
  vendor: string;
  amount: number;
  notes: string;
  frequency: RecurrenceFrequency;
  /** Prima occorrenza, e ancora della cadenza: ogni occorrenza è
   *  `startDate + N periodi`, mai "la precedente + 1 periodo". */
  startDate: string;
  /** null = senza fine. */
  endDate: string | null;
  /** false = interrotto: non genera più nulla, lo storico resta. */
  active: boolean;
  /** Date (`yyyy-mm-dd`) che la regola NON deve più creare: occorrenze
   *  eliminate o spostate a mano. Il motore ricrea ogni data che manca, e
   *  senza questo elenco un movimento eliminato ricompariva al giro dopo.
   *  Facoltativo: le regole salvate prima non ce l'hanno (= nessuna). */
  skippedDates?: string[];
  createdAt: string;
  /** Ora dell'ultima modifica (ISO) — LWW per-riga del sync multi-dispositivo. */
  updatedAt: string;
}

export interface AppState {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
  portfolios: Portfolio[];
  investmentAssets: InvestmentAsset[];
  investmentTransactions: InvestmentTransaction[];
  scanMemory: ScanMemory[];
  recurringRules: RecurringRule[];
}

/** Campi modificabili in blocco su N movimenti con una sola UPDATE.
 *  Whitelist deliberata: `date` e `kind` restano fuori perché cambiarli in
 *  blocco snaturerebbe i movimenti (la data è ciò che distingue le occorrenze
 *  di una serie ricorrente l'una dall'altra). */
export interface TransactionBulkChanges {
  categoryId?: string | null;
  vendorId?: string;
  vendor?: string;
  accountId?: string;
  checked?: boolean;
  amount?: number;
  notes?: string;
}

export interface Repository {
  load(): Promise<AppState>;
  /** Ciò che è GIÀ sul dispositivo, senza toccare la rete — per dipingere
   *  subito invece di lasciare lo schermo vuoto durante lo scaricamento.
   *  `null` quando non c'è niente di locale (primo accesso su un dispositivo
   *  nuovo): lì si aspetta `load()`, perché mostrare un'app vuota che poi si
   *  riempie è peggio di un'attesa dichiarata.
   *  La implementa il solo `SyncRepository`: è l'unico che tiene una copia
   *  locale, e negli altri `load()` è già la via più breve. */
  loadFast?(): Promise<AppState | null>;
  // accounts
  upsertAccount(a: Account): Promise<Account>;
  /** `moveTo`: il conto che eredita movimenti, budget e ricorrenti; `null` li
   *  elimina con lui. Obbligatorio: nella coda `undefined` diventerebbe `null`
   *  (JSON) e un'eliminazione. */
  deleteAccount(id: string, moveTo: string | null): Promise<void>;
  // categories
  upsertCategory(c: Category): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  bulkInsertCategories(items: Category[]): Promise<Category[]>;
  // vendors
  upsertVendor(v: Vendor): Promise<Vendor>;
  deleteVendor(id: string): Promise<void>;
  bulkInsertVendors(items: Vendor[]): Promise<Vendor[]>;
  // transactions
  upsertTransaction(t: Transaction): Promise<Transaction>;
  /** Bulk insert atomico — usato dall'import su file grandi: batch a chunk di
   *  ~200 righe lato Supabase, evita il drift state↔DB del while-await loop e
   *  riduce drasticamente il rischio di rate-limit. Restituisce il numero di
   *  righe effettivamente inserite (i duplicati per id vengono skippati). */
  bulkInsertTransactions(items: Transaction[]): Promise<Transaction[]>;
  /** Bulk delete: una singola query DELETE WHERE id IN (...) (chunk 500 su
   *  Supabase per stare entro i limiti di payload PostgREST). Evita gli N
   *  round-trip che a 1000+ righe esaurivano timeout/rate-limit. */
  bulkDeleteTransactions(ids: string[]): Promise<number>;
  /** Bulk update di un sottoinsieme di campi (categoria, vendor, conto,
   *  checked) su N transactions. Una singola UPDATE WHERE id IN (...) per
   *  ogni valore univoco — copre il 99% dei casi di "modifica in blocco"
   *  senza fare N PATCH separati. Restituisce quante righe sono state
   *  toccate. Le tx restanti nello state vanno ricaricate dal repo. */
  bulkUpdateTransactions(
    ids: string[],
    changes: TransactionBulkChanges
  ): Promise<number>;
  deleteTransaction(id: string): Promise<void>;
  /** Elimina tutti i movimenti collegati al fornitore. Usato per la pulizia
   *  del catch-all "Sconosciuto" o di un fornitore prima di eliminarlo. */
  deleteTransactionsByVendor(vendorId: string): Promise<number>;
  // budgets
  upsertBudget(b: BudgetEntry): Promise<BudgetEntry>;
  deleteBudget(id: string): Promise<void>;
  // scan memory (apprendimento scansione scontrini)
  upsertScanMemory(m: ScanMemory): Promise<ScanMemory>;
  // movimenti ricorrenti (regole)
  upsertRecurringRule(r: RecurringRule): Promise<RecurringRule>;
  deleteRecurringRule(id: string): Promise<void>;
  // investments
  upsertPortfolio(p: Portfolio): Promise<Portfolio>;
  deletePortfolio(id: string): Promise<void>;
  upsertInvestmentAsset(a: InvestmentAsset): Promise<InvestmentAsset>;
  upsertInvestmentTransaction(
    t: InvestmentTransaction,
    cashMovement: Transaction
  ): Promise<{ tx: InvestmentTransaction; cash: Transaction }>;
  deleteInvestmentTransaction(id: string): Promise<void>;
  // misc
  clearAll(): Promise<void>;
  isRemote: boolean;
}
