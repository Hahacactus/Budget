import type {
  Account,
  AppState,
  BudgetEntry,
  BudgetPeriod,
  Category,
  InvestmentAsset,
  InvestmentSide,
  InvestmentTransaction,
  Portfolio,
  RecurringRule,
  Transaction,
  TransactionBulkChanges,
  TransactionKind,
  Vendor,
} from "./types";
import type { RecurrenceFrequency } from "./recurrence";

export interface StoreContextValue extends AppState {
  ready: boolean;
  /** I dati ci sono ma sono cifrati e la chiave non è su questo dispositivo.
   *  Diverso da "vuoto": non c'è niente da creare, c'è da sbloccare. */
  keysLocked: boolean;
  isRemote: boolean;
  refresh: () => Promise<void>;
  // accounts
  addAccount: (input: {
    name: string;
    color: string;
    initialBalance?: number;
  }) => Promise<Account>;
  updateAccount: (a: Account) => Promise<void>;
  deleteAccount: (id: string, moveTo: string | null) => Promise<void>;
  // categories
  addCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  updateCategory: (c: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  importCategories: (
    items: Array<{
      name: string;
      kind: TransactionKind;
      color?: string;
      /** Nome della categoria padre (se sotto-categoria). Lookup
       *  case-insensitive nello stesso kind. Se non trovato, ignorato. */
      parent?: string;
    }>
  ) => Promise<number>;
  // vendors
  addVendor: (input: {
    name: string;
    color?: string;
    icon?: string | null;
    notes?: string;
  }) => Promise<Vendor>;
  updateVendor: (v: Vendor) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  importVendors: (
    items: Array<{ name: string; color?: string; notes?: string }>
  ) => Promise<number>;
  // transactions
  addTransaction: (
    input: Omit<
      Transaction,
      "id" | "createdAt" | "updatedAt" | "accountId" | "vendor"
    > & {
      accountId?: string;
      /** Il nome del fornitore può essere derivato dal vendorId. Se passato
       *  esplicitamente, prevale (utile per movimenti storici importati con
       *  un nome già presente). Se assente, viene preso da vendors[vendorId]. */
      vendor?: string;
    }
  ) => Promise<Transaction>;
  /** Bulk add atomico per l'import: tiene un lock sul refresh-on-focus
   *  durante tutta l'operazione (sennò due tab o un focus a metà import
   *  ricaricano lo state e creano duplicati o perdite), insert in chunk
   *  via repo.bulkInsertTransactions, refresh finale singolo. Restituisce
   *  il numero di righe effettivamente create. */
  bulkAddTransactions: (
    items: Array<
      Omit<
        Transaction,
        "id" | "createdAt" | "updatedAt" | "accountId" | "vendor"
      > & {
        accountId?: string;
        vendor?: string;
      }
    >
  ) => Promise<number>;
  updateTransaction: (t: Transaction) => Promise<void>;
  toggleCheck: (id: string) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  /** Bulk delete: una sola query DELETE WHERE id IN (...) chunked.
   *  Necessario per gestire >1000 righe senza N round-trip. Tiene il
   *  lock sul refresh-on-focus durante l'operazione. */
  bulkDeleteTransactions: (ids: string[]) => Promise<number>;
  /** Bulk update di campi su N transactions: sostituisce N PATCH separati
   *  con una singola UPDATE WHERE id IN (...). Tiene il lock refresh. */
  bulkUpdateTransactions: (
    ids: string[],
    changes: TransactionBulkChanges
  ) => Promise<number>;
  /** Elimina TUTTI i movimenti collegati al fornitore. Usato dalla pagina
   *  /vendors per pulire i movimenti orfani su "Sconosciuto". Restituisce il
   *  numero di movimenti eliminati. */
  deleteTransactionsByVendor: (vendorId: string) => Promise<number>;
  // budgets
  setBudget: (
    monthKey: string,
    categoryId: string,
    amount: number,
    /** null = budget complessivo (vale per tutti i conti). */
    accountId: string | null,
    period?: BudgetPeriod
  ) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  // movimenti ricorrenti (regole: il movimento nasce quando la data arriva)
  /** Crea la regola e materializza subito le occorrenze già dovute (nessuna
   *  futura: quelle nascono quando è il loro momento). */
  addRecurringRule: (input: {
    kind: TransactionKind;
    accountId: string;
    categoryId?: string | null;
    vendorId?: string | null;
    vendor?: string;
    amount: number;
    notes?: string;
    frequency: RecurrenceFrequency;
    startDate: string;
    /** null/omesso = senza fine. */
    endDate?: string | null;
  }) => Promise<RecurringRule>;
  /** Modifica la regola. Vale dalle occorrenze successive: quelle già create
   *  restano com'erano (sono movimenti realmente avvenuti). Per interrompere
   *  un ricorrente si passa `active: false`. */
  updateRecurringRule: (rule: RecurringRule) => Promise<void>;
  /** Elimina la regola. I movimenti già generati NON vengono toccati. */
  deleteRecurringRule: (id: string) => Promise<void>;
  // scan memory (apprendimento scansione scontrini)
  /** Registra le scelte finali dell'utente per un esercente scansionato
   *  (una riga per impronta): al prossimo scontrino dello stesso esercente
   *  il form si precompila con fornitore/categoria/conto appresi. */
  learnScanChoice: (input: {
    fingerprints: string[];
    vendorId: string | null;
    categoryId: string | null;
    accountId: string | null;
  }) => Promise<void>;
  // investments
  addPortfolio: (input: {
    name: string;
    note?: string;
    color?: string;
  }) => Promise<Portfolio>;
  updatePortfolio: (p: Portfolio) => Promise<void>;
  deletePortfolio: (id: string) => Promise<void>;
  /** Crea/riusa l'asset, inserisce il trade e crea il movimento di cassa
   *  collegato (BUY=expense, SELL=income). Gli investimenti sono gestiti A
   *  PARTE: nessuna categoria/fornitore (la cassa è esclusa da spese/budget).
   *  Ritorna il trade creato. */
  addInvestmentTransaction: (input: {
    portfolioId: string;
    asset: { symbol: string; name: string; currency: string; assetType?: string | null; exchange?: string | null; isin?: string | null; livePrice?: number | null };
    side: InvestmentSide;
    date: string;
    quantity: number;
    price: number;
    fees: number;
    fxRate: number;
    accountId: string;
    notes?: string;
  }) => Promise<InvestmentTransaction>;
  /** Modifica un trade esistente (stesso asset) e RICALCOLA il movimento di
   *  cassa collegato in-place (stesso id → nessun doppione). */
  updateInvestmentTransaction: (input: {
    id: string;
    side: InvestmentSide;
    date: string;
    quantity: number;
    price: number;
    fees: number;
    fxRate: number;
    accountId: string;
    notes?: string | null;
  }) => Promise<InvestmentTransaction | undefined>;
  deleteInvestmentTransaction: (id: string) => Promise<void>;
  setManualPrice: (assetId: string, price: number | null) => Promise<void>;
  /** Aggiorna i campi dell'asset (es. ISIN) — edit utente, timbra updatedAt. */
  updateInvestmentAsset: (asset: InvestmentAsset) => Promise<void>;
  /** Aggiorna last_price degli asset dai prezzi passati (recuperati dal proxy). */
  applyQuotes: (quotes: Array<{ symbol: string; price: number }>) => Promise<void>;
  // helpers
  defaultAccountId: () => string;
}
