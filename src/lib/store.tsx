"use client";

import * as React from "react";
import { v4 as uuid } from "uuid";
import { getRepository } from "./storage";
import { PRIMARY_ACCOUNT_ID, UNKNOWN_VENDOR_ID } from "./seed";
import type {
  Account,
  AppState,
  BudgetEntry,
  BudgetPeriod,
  Category,
  Repository,
  Transaction,
  TransactionKind,
  Vendor,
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
  // vendors
  addVendor: (input: {
    name: string;
    color?: string;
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
  updateTransaction: (t: Transaction) => Promise<void>;
  toggleCheck: (id: string) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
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
  // helpers
  defaultAccountId: () => string;
}

const StoreContext = React.createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState>({
    accounts: [],
    categories: [],
    vendors: [],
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

  // Refresh ON FOCUS / visibility change: se hai due tab aperte e ne aggiorni
  // una (es. elimini un movimento), tornando sull'altra ricarica i dati dal
  // repo così non resta uno state stale. Throttle a 1 refresh/2s per non
  // tempestare il DB ad ogni piccolo cambio focus. Solo se ready (= il primo
  // load è andato a buon fine) e solo per repo remoti (Supabase): per
  // localStorage non c'è bisogno, è già condiviso tra tab.
  React.useEffect(() => {
    if (!ready || !repo.isRemote) return;
    if (typeof window === "undefined") return;
    let lastRefresh = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const doRefresh = async () => {
      try {
        const data = await repo.load();
        setState(data);
        lastRefresh = Date.now();
      } catch (e) {
        // Silenzioso: un fail di refresh non deve interrompere l'utente.
        console.warn("[store] refresh on focus failed:", e);
      }
    };
    const onFocus = () => {
      if (document.hidden) return;
      const sinceLast = Date.now() - lastRefresh;
      if (sinceLast < 2000) return; // throttle
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(doRefresh, 100);
    };
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [ready, repo]);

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

  // ---- Vendors ----
  const addVendor: StoreContextValue["addVendor"] = async (input) => {
    const trimmed = input.name.trim();
    // Pre-check duplicato (case-insensitive). Lo storage rifiuta comunque, ma
    // qui possiamo dare un messaggio più carino + auto-selezionare l'esistente.
    const dup = state.vendors.find(
      (v) => v.name.toLowerCase().trim() === trimmed.toLowerCase()
    );
    if (dup) {
      throw new Error(
        `Esiste già un fornitore con nome "${dup.name}". Scegli un altro nome o usa quello esistente.`
      );
    }
    const v: Vendor = {
      id: uuid(),
      name: trimmed,
      color: input.color ?? null,
      notes: input.notes ?? null,
      isSystem: false,
      createdAt: new Date().toISOString(),
    };
    await repo.upsertVendor(v);
    setState((s) => ({ ...s, vendors: [...s.vendors, v] }));
    return v;
  };

  const updateVendor: StoreContextValue["updateVendor"] = async (v) => {
    if (v.id === UNKNOWN_VENDOR_ID && v.name !== "Sconosciuto") {
      throw new Error(
        'Non puoi rinominare il fornitore di sistema "Sconosciuto".'
      );
    }
    await repo.upsertVendor(v);
    setState((s) => ({
      ...s,
      vendors: s.vendors.map((x) => (x.id === v.id ? v : x)),
      // Denormalizza il nome nelle transactions collegate.
      transactions: s.transactions.map((t) =>
        t.vendorId === v.id ? { ...t, vendor: v.name } : t
      ),
    }));
  };

  const importVendors: StoreContextValue["importVendors"] = async (items) => {
    const now = new Date().toISOString();
    // Deduplico anche QUI lato client: se l'utente carica un file con lo stesso
    // fornitore due volte, lo prendiamo solo una. Inoltre confrontiamo con i
    // vendor già esistenti (case-insensitive) per non duplicare nemmeno quelli.
    const seen = new Set<string>(
      state.vendors.map((v) => v.name.toLowerCase().trim())
    );
    const candidates: Vendor[] = [];
    for (const i of items) {
      const trimmed = i.name.trim();
      if (!trimmed) continue;
      const k = trimmed.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      candidates.push({
        id: uuid(),
        name: trimmed,
        color: i.color ?? null,
        notes: i.notes ?? null,
        isSystem: false,
        createdAt: now,
      });
    }
    if (candidates.length === 0) return 0;
    const inserted = await repo.bulkInsertVendors(candidates);
    if (inserted.length) {
      setState((s) => ({ ...s, vendors: [...s.vendors, ...inserted] }));
    }
    return inserted.length;
  };

  const deleteVendor: StoreContextValue["deleteVendor"] = async (id) => {
    if (id === UNKNOWN_VENDOR_ID) {
      throw new Error('Non puoi eliminare il fornitore di sistema "Sconosciuto".');
    }
    await repo.deleteVendor(id);
    setState((s) => ({
      ...s,
      vendors: s.vendors.filter((v) => v.id !== id),
      // I movimenti collegati passano al "Sconosciuto"
      transactions: s.transactions.map((t) =>
        t.vendorId === id
          ? { ...t, vendorId: UNKNOWN_VENDOR_ID, vendor: "Sconosciuto" }
          : t
      ),
    }));
  };

  // ---- Transactions ----
  const addTransaction: StoreContextValue["addTransaction"] = async (input) => {
    const now = new Date().toISOString();
    // Risolvi il nome del vendor: prima prova quello passato esplicitamente,
    // poi cerca per id, sennò fallback al "Sconosciuto".
    const vendorId = input.vendorId ?? UNKNOWN_VENDOR_ID;
    const vendor =
      input.vendor ??
      state.vendors.find((v) => v.id === vendorId)?.name ??
      "Sconosciuto";
    const t: Transaction = {
      ...input,
      vendorId,
      vendor,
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
    // Auto-denormalizza il nome dal vendorId (così se l'utente cambia il
    // vendor con il dropdown, anche `vendor` si aggiorna).
    const resolvedName =
      state.vendors.find((v) => v.id === t.vendorId)?.name ?? t.vendor;
    const updated = {
      ...t,
      vendor: resolvedName,
      updatedAt: new Date().toISOString(),
    };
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

  const deleteTransactionsByVendor: StoreContextValue["deleteTransactionsByVendor"] =
    async (vendorId) => {
      const count = await repo.deleteTransactionsByVendor(vendorId);
      // Aggiorna lo state locale eliminando le transazioni collegate. Il
      // count restituito dal DB potrebbe differire (es. utente con due tab
      // aperte): in tal caso fidiamoci dello state e non del count.
      setState((s) => ({
        ...s,
        transactions: s.transactions.filter((t) => t.vendorId !== vendorId),
      }));
      return count;
    };

  // ---- Budgets ----
  const setBudget: StoreContextValue["setBudget"] = async (
    monthKey,
    categoryId,
    amount,
    accountId,
    period
  ) => {
    // accountId qui può essere ESPLICITAMENTE null (= complessivo). Non lo
    // sostituiamo con il default: lo passiamo così com'è.
    const per: BudgetPeriod = period ?? "monthly";
    const existing = state.budgets.find(
      (b) =>
        b.monthKey === monthKey &&
        b.categoryId === categoryId &&
        b.accountId === accountId &&
        (b.period ?? "monthly") === per
    );
    const entry: BudgetEntry = existing
      ? { ...existing, period: per, amount }
      : {
          id: uuid(),
          monthKey,
          period: per,
          accountId,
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
    addVendor,
    updateVendor,
    deleteVendor,
    importVendors,
    addTransaction,
    updateTransaction,
    toggleCheck,
    deleteTransaction,
    deleteTransactionsByVendor,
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
