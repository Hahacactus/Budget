export type TransactionKind = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  kind: TransactionKind;
  color?: string | null;
  icon?: string | null;
  createdAt: string;
}

export interface Transaction {
  id: string;
  date: string; // ISO date (yyyy-mm-dd)
  kind: TransactionKind;
  categoryId: string | null;
  vendor: string;
  amount: number; // always positive; sign derived from kind
  notes?: string | null;
  checked: boolean;
  receiptImage?: string | null; // dataURL or storage URL
  createdAt: string;
  updatedAt: string;
}

export interface BudgetEntry {
  id: string;
  monthKey: string; // "2025-04"
  categoryId: string;
  amount: number;
}

export interface AppState {
  categories: Category[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
}

export interface Repository {
  load(): Promise<AppState>;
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
