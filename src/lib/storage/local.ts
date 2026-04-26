import type {
  Account,
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
} from "../types";
import { PRIMARY_ACCOUNT_ID, SEED_ACCOUNTS, SEED_CATEGORIES } from "../seed";

// Bumpata a v2 col multi-conto: il vecchio formato v1 viene ignorato e re-seedato
// per evitare entry orfane senza accountId. L'utente ci ha confermato che i dati
// attuali sono test e si possono azzerare.
const KEY = "familyvault.v2";

function emptyState(): AppState {
  return { accounts: [], categories: [], transactions: [], budgets: [] };
}

function read(): AppState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      const seeded: AppState = {
        accounts: SEED_ACCOUNTS,
        categories: SEED_CATEGORIES,
        transactions: [],
        budgets: [],
      };
      window.localStorage.setItem(KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    // Self-heal: se mancano accounts (es. utente con state v2 corrotto), aggiungo i seed.
    if (!parsed.accounts || parsed.accounts.length === 0) {
      parsed.accounts = SEED_ACCOUNTS;
    }
    return {
      accounts: parsed.accounts ?? [],
      categories: parsed.categories ?? [],
      transactions: parsed.transactions ?? [],
      budgets: parsed.budgets ?? [],
    };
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

  async upsertAccount(a: Account) {
    const s = read();
    const idx = s.accounts.findIndex((x) => x.id === a.id);
    if (idx === -1) s.accounts.push(a);
    else s.accounts[idx] = a;
    write(s);
    return a;
  }

  async deleteAccount(id: string) {
    const s = read();
    // Safety: non permetto di eliminare l'ultimo conto (l'app non ha senso senza).
    if (s.accounts.length <= 1) {
      throw new Error("Devi avere almeno un conto.");
    }
    // Reassign transactions/budgets del conto eliminato al primo conto rimanente.
    const remaining = s.accounts.filter((a) => a.id !== id);
    const fallbackId = remaining[0]?.id ?? PRIMARY_ACCOUNT_ID;
    s.accounts = remaining;
    s.transactions = s.transactions.map((t) =>
      t.accountId === id ? { ...t, accountId: fallbackId } : t
    );
    s.budgets = s.budgets.map((b) =>
      b.accountId === id ? { ...b, accountId: fallbackId } : b
    );
    write(s);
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
    // Promuove a top-level eventuali sotto-categorie del padre eliminato.
    s.categories = s.categories.map((c) =>
      c.parentId === id ? { ...c, parentId: null } : c
    );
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
