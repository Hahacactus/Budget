"use client";

import * as React from "react";
import { v4 as uuid } from "uuid";
import { getRepository } from "./storage";
import type {
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
  TransactionKind,
} from "./types";

interface StoreContextValue extends AppState {
  ready: boolean;
  isRemote: boolean;
  refresh: () => Promise<void>;
  // categories
  addCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
  }) => Promise<Category>;
  updateCategory: (c: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  importCategories: (
    items: Array<{ name: string; kind: TransactionKind; color?: string }>
  ) => Promise<number>;
  // transactions
  addTransaction: (
    input: Omit<Transaction, "id" | "createdAt" | "updatedAt">
  ) => Promise<Transaction>;
  updateTransaction: (t: Transaction) => Promise<void>;
  toggleCheck: (id: string) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  // budgets
  setBudget: (
    monthKey: string,
    categoryId: string,
    amount: number
  ) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
}

const StoreContext = React.createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState>({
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

  const addCategory: StoreContextValue["addCategory"] = async (input) => {
    const c: Category = {
      id: uuid(),
      name: input.name.trim(),
      kind: input.kind,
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
      categories: s.categories.filter((c) => c.id !== id),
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

  const addTransaction: StoreContextValue["addTransaction"] = async (input) => {
    const now = new Date().toISOString();
    const t: Transaction = {
      ...input,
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

  const setBudget: StoreContextValue["setBudget"] = async (
    monthKey,
    categoryId,
    amount
  ) => {
    const existing = state.budgets.find(
      (b) => b.monthKey === monthKey && b.categoryId === categoryId
    );
    const entry: BudgetEntry = existing
      ? { ...existing, amount }
      : { id: uuid(), monthKey, categoryId, amount };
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
