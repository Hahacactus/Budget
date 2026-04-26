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

export interface Transaction {
  id: string;
  date: string; // ISO date (yyyy-mm-dd)
  kind: TransactionKind;
  accountId: string;
  categoryId: string | null;
  vendor: string;
  amount: number; // always positive; sign derived from kind
  notes?: string | null;
  checked: boolean;
  receiptImage?: string | null; // dataURL or storage URL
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
  accountId: string;
  categoryId: string;
  amount: number;
}

export interface AppState {
  accounts: Account[];
  categories: Category[];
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
  // transactions
  upsertTransaction(t: Transaction): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;
  // budgets
  upsertBudget(b: BudgetEntry): Promise<BudgetEntry>;
  deleteBudget(id: string): Promise<void>;
  // misc
  clearAll(): Promise<void>;
  isRemote: boolean;
}

export type RepoEvent = { type: "change" };
