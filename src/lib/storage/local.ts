import type {
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
} from "../types";
import { SEED_CATEGORIES } from "../seed";

const KEY = "familyvault.v1";

function emptyState(): AppState {
  return { categories: [], transactions: [], budgets: [] };
}

function read(): AppState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      const seeded: AppState = {
        categories: SEED_CATEGORIES,
        transactions: [],
        budgets: [],
      };
      window.localStorage.setItem(KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw) as AppState;
  } catch {
    return emptyState();
  }
}

function write(state: AppState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(state));
}

export class LocalRepository implements Repository {
  isRemote = false;

  async load(): Promise<AppState> {
    return read();
  }

  async upsertCategory(c: Category) {
    const s = read();
    const idx = s.categories.findIndex((x) => x.id === c.id);
    if (idx === -1) s.categories.push(c);
    else s.categories[idx] = c;
    write(s);
    return c;
  }

  async deleteCategory(id: string) {
    const s = read();
    s.categories = s.categories.filter((c) => c.id !== id);
    // null out references in transactions to preserve history
    s.transactions = s.transactions.map((t) =>
      t.categoryId === id ? { ...t, categoryId: null } : t
    );
    s.budgets = s.budgets.filter((b) => b.categoryId !== id);
    write(s);
  }

  async bulkInsertCategories(items: Category[]) {
    const s = read();
    const byKey = new Map(
      s.categories.map((c) => [`${c.kind}:${c.name.toLowerCase()}`, c])
    );
    const inserted: Category[] = [];
    for (const c of items) {
      const k = `${c.kind}:${c.name.toLowerCase()}`;
      if (!byKey.has(k)) {
        s.categories.push(c);
        byKey.set(k, c);
        inserted.push(c);
      }
    }
    write(s);
    return inserted;
  }

  async upsertTransaction(t: Transaction) {
    const s = read();
    const idx = s.transactions.findIndex((x) => x.id === t.id);
    if (idx === -1) s.transactions.push(t);
    else s.transactions[idx] = t;
    write(s);
    return t;
  }

  async deleteTransaction(id: string) {
    const s = read();
    s.transactions = s.transactions.filter((t) => t.id !== id);
    write(s);
  }

  async upsertBudget(b: BudgetEntry) {
    const s = read();
    const idx = s.budgets.findIndex((x) => x.id === b.id);
    if (idx === -1) s.budgets.push(b);
    else s.budgets[idx] = b;
    write(s);
    return b;
  }

  async deleteBudget(id: string) {
    const s = read();
    s.budgets = s.budgets.filter((b) => b.id !== id);
    write(s);
  }

  async clearAll() {
    write(emptyState());
  }
}
