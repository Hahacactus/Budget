export type TransactionKind = "income" | "expense";

export interface Account {
  id: string;
  name: string;
  color: string; // hex (#RRGGBB) — guida il theming dinamico dell'UI
  initialBalance: number; // saldo iniziale, default 0
  createdAt: string;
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
}

export interface AppState {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
}

export interface Repository {
  load(): Promise<AppState>;
  // accounts
  upsertAccount(a: Account): Promise<Account>;
  deleteAccount(id: string): Promise<void>;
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
    changes: {
      categoryId?: string | null;
      vendorId?: string;
      vendor?: string;
      accountId?: string;
      checked?: boolean;
    }
  ): Promise<number>;
  deleteTransaction(id: string): Promise<void>;
  /** Elimina tutti i movimenti collegati al fornitore. Usato per la pulizia
   *  del catch-all "Sconosciuto" o di un fornitore prima di eliminarlo. */
  deleteTransactionsByVendor(vendorId: string): Promise<number>;
  // budgets
  upsertBudget(b: BudgetEntry): Promise<BudgetEntry>;
  deleteBudget(id: string): Promise<void>;
  // misc
  clearAll(): Promise<void>;
  isRemote: boolean;
}

export type RepoEvent = { type: "change" };
