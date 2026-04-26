"use client";

import * as React from "react";
import { v4 as uuid } from "uuid";
import { getRepository } from "./storage";
import { PRIMARY_ACCOUNT_ID } from "./seed";
import type {
  Account,
  AppState,
  BudgetEntry,
  BudgetPeriod,
  Category,
  Repository,
  Transaction,
  TransactionKind,
} from "./types";

interface StoreContextValue extends AppState {
  ready: boolean;
  isRemote: boolean;
  refresh: () => Promise<void>;
  // accounts
  addAccount: (input: {
    name: string;
    color: string;
    initialBalance?: number;
  }) => Promise<Account>;
  updateAccount: (a: Account) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  // categories
  addCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    parentId?: string | null;
  }) => Promise<Category>;
  updateCategory: (c: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  importCategories: (
    items: Array<{ name: string; kind: TransactionKind; color?: string }>
  ) => Promise<number>;
  // transactions
  addTransaction: (
    input: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<Transaction>;
  updateTransaction: (t: Transaction) => Promise<void>;
  toggleCheck: (id: string) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  // budgets — il `period` indica se monthKey è un mese ("2026-04"), un
  // trimestre ("2026-Q2") o un anno ("2026"). Default monthly per
  // retrocompatibilità con i call site esistenti.
  setBudget: (
    monthKey: string,
    categoryId: string,
    amount: number,
    accountId?: string,
    period?: BudgetPeriod
  ) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  // helpers
  defaultAccountId: () => string;
}

const StoreContext = React.createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState>({
    accounts: [],
    categories: [],
    transactions: [],
    budgets: [],
  });
  const [ready, setReady] = React.useState(false);
  const repoRef = React.useRef<Repository | null>(null);

  const repo = React.useMemo(() => {
    if (!repoRef.current) repoRef.current = getRepository();
    return repoRef.current;
  }, []);

  const refresh = React.useCallback(async () => {
    const data = await repo.load();
    setState(data);
  }, [repo]);

  // Helper: l'id del conto da usare quando il chiamante non ne specifica uno.
  // Usiamo il primo conto in ordine di created_at per stabilità. Se per qualche
  // motivo lo state è ancora vuoto (es. caricamento in corso), fallback al
  // PRIMARY_ACCOUNT_ID conosciuto. Il chiamante può sempre passare accountId.
  const defaultAccountId = React.useCallback(() => {
    return state.accounts[0]?.id ?? PRIMARY_ACCOUNT_ID;
  }, [state.accounts]);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await repo.load();
        if (mounted) {
          setState(data);
          setReady(true);
        }
      } catch (e) {
        console.error("Errore inizializzazione storage:", e);
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [repo]);

  // ---- Accounts ----
  const addAccount: StoreContextValue["addAccount"] = async (input) => {
    const a: Account = {
      id: uuid(),
      name: input.name.trim(),
      color: input.color,
      initialBalance: input.initialBalance ?? 0,
      createdAt: new Date().toISOString(),
    };
    await repo.upsertAccount(a);
    setState((s) => ({ ...s, accounts: [...s.accounts, a] }));
    return a;
  };

  const updateAccount: StoreContextValue["updateAccount"] = async (a) => {
    await repo.upsertAccount(a);
    setState((s) => ({
      ...s,
      accounts: s.accounts.map((x) => (x.id === a.id ? a : x)),
    }));
  };

  const deleteAccount: StoreContextValue["deleteAccount"] = async (id) => {
    if (state.accounts.length <= 1) {
      throw new Error("Devi avere almeno un conto.");
    }
    await repo.deleteAccount(id);
    // Refresh completo: le transactions/budgets sono state riassegnate al fallback
    // server-side, è più affidabile rileggere lo stato che ricalcolarlo qui.
    await refresh();
  };

  // ---- Categories ----
  const addCategory: StoreContextValue["addCategory"] = async (input) => {
    const c: Category = {
      id: uuid(),
      name: input.name.trim(),
      kind: input.kind,
      parentId: input.parentId ?? null,
      color: input.color ?? null,
      icon: null,
      createdAt: new Date().toISOString(),
    };
    await repo.upsertCategory(c);
    setState((s) => ({ ...s, categories: [...s.categories, c] }));
    return c;
  };

  const updateCategory: StoreContextValue["updateCategory"] = async (c) => {
    await repo.upsertCategory(c);
    setState((s) => ({
      ...s,
      categories: s.categories.map((x) => (x.id === c.id ? c : x)),
    }));
  };

  const deleteCategory: StoreContextValue["deleteCategory"] = async (id) => {
    await repo.deleteCategory(id);
    setState((s) => ({
      ...s,
      categories: s.categories
        .filter((c) => c.id !== id)
        // promozione a top-level delle sotto-categorie del padre eliminato
        .map((c) => (c.parentId === id ? { ...c, parentId: null } : c)),
      transactions: s.transactions.map((t) =>
        t.categoryId === id ? { ...t, categoryId: null } : t
      ),
      budgets: s.budgets.filter((b) => b.categoryId !== id),
    }));
  };

  const importCategories: StoreContextValue["importCategories"] = async (
    items
  ) => {
    const now = new Date().toISOString();
    const candidates: Category[] = items
      .map((i) => ({
        id: uuid(),
        name: i.name.trim(),
        kind: i.kind,
        // Le categorie importate sono sempre top-level: per organizzarle in
        // gerarchia l'utente le sposta dopo dalla pagina Categorie.
        parentId: null,
        color: i.color ?? null,
        icon: null,
        createdAt: now,
      }))
      .filter((c) => c.name.length > 0);
    const inserted = await repo.bulkInsertCategories(candidates);
    if (inserted.length) {
      setState((s) => ({ ...s, categories: [...s.categories, ...inserted] }));
    }
    return inserted.length;
  };

  // ---- Transactions ----
  const addTransaction: StoreContextValue["addTransaction"] = async (input) => {
    const now = new Date().toISOString();
    const t: Transaction = {
      ...input,
      // Se il chiamante non specifica accountId, usiamo il primo conto disponibile.
      // In fase 2, il chiamante (form) passerà l'accountId del conto attualmente
      // selezionato dal context, oppure il "default" se complessivo è attivo.
      accountId: input.accountId ?? defaultAccountId(),
      id: uuid(),
      createdAt: now,
      updatedAt: now,
    };
    await repo.upsertTransaction(t);
    setState((s) => ({ ...s, transactions: [t, ...s.transactions] }));
    return t;
  };

  const updateTransaction: StoreContextValue["updateTransaction"] = async (
    t
  ) => {
    const updated = { ...t, updatedAt: new Date().toISOString() };
    await repo.upsertTransaction(updated);
    setState((s) => ({
      ...s,
      transactions: s.transactions.map((x) => (x.id === t.id ? updated : x)),
    }));
  };

  const toggleCheck: StoreContextValue["toggleCheck"] = async (id) => {
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return;
    await updateTransaction({ ...tx, checked: !tx.checked });
  };

  const deleteTransaction: StoreContextValue["deleteTransaction"] = async (
    id
  ) => {
    await repo.deleteTransaction(id);
    setState((s) => ({
      ...s,
      transactions: s.transactions.filter((t) => t.id !== id),
    }));
  };

  // ---- Budgets ----
  const setBudget: StoreContextValue["setBudget"] = async (
    monthKey,
    categoryId,
    amount,
    accountId,
    period
  ) => {
    const accId = accountId ?? defaultAccountId();
    const per: BudgetPeriod = period ?? "monthly";
    // Identifichiamo il budget esistente anche per period: stesso categoria/conto
    // ma con period diverso significa due budget distinti (es. "spesa
    // alimentare 600€/mese" + "spesa alimentare 6500€/anno").
    const existing = state.budgets.find(
      (b) =>
        b.monthKey === monthKey &&
        b.categoryId === categoryId &&
        b.accountId === accId &&
        (b.period ?? "monthly") === per
    );
    const entry: BudgetEntry = existing
      ? { ...existing, period: per, amount }
      : {
          id: uuid(),
          monthKey,
          period: per,
          accountId: accId,
          categoryId,
          amount,
        };
    await repo.upsertBudget(entry);
    setState((s) => {
      const without = s.budgets.filter((b) => b.id !== entry.id);
      return { ...s, budgets: [...without, entry] };
    });
  };

  const deleteBudget: StoreContextValue["deleteBudget"] = async (id) => {
    await repo.deleteBudget(id);
    setState((s) => ({ ...s, budgets: s.budgets.filter((b) => b.id !== id) }));
  };

  const value: StoreContextValue = {
    ...state,
    ready,
    isRemote: repo.isRemote,
    refresh,
    addAccount,
    updateAccount,
    deleteAccount,
    addCategory,
    updateCategory,
    deleteCategory,
    importCategories,
    addTransaction,
    updateTransaction,
    toggleCheck,
    deleteTransaction,
    setBudget,
    deleteBudget,
    defaultAccountId,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = React.useContext(StoreContext);
  if (!ctx)
    throw new Error("useStore deve essere usato dentro <StoreProvider>");
  return ctx;
}
