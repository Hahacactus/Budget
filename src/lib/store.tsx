"use client";

import * as React from "react";
import { v4 as uuid } from "uuid";
import { getRepository } from "./storage";
import { getSystemVendorId } from "./seed";
import { createClient } from "./supabase/client";
import type {
  Account,
  AppState,
  BudgetEntry,
  BudgetPeriod,
  Category,
  InvestmentAsset,
  InvestmentTransaction,
  Portfolio,
  RecurringRule,
  Repository,
  ScanMemory,
  Transaction,
  TransactionBulkChanges,
  Vendor,
} from "./types";
import type { StoreContextValue } from "./store-types";
import { pendingWork } from "./recurring-rules";
import { KeysLockedError } from "./storage/crypto-rows";

const StoreContext = React.createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState>({
    accounts: [],
    categories: [],
    vendors: [],
    transactions: [],
    budgets: [],
    portfolios: [],
    investmentAssets: [],
    investmentTransactions: [],
    scanMemory: [],
    recurringRules: [],
  });
  const [ready, setReady] = React.useState(false);
  // I dati esistono ma sono cifrati e la chiave non è su questo dispositivo.
  const [keysLocked, setKeysLocked] = React.useState(false);
  const repoRef = React.useRef<Repository | null>(null);
  // Lock per disabilitare il refresh-on-focus durante operazioni in cui un
  // ricaricamento dello state a metà romperebbe l'invariant (es. bulk import:
  // aggiungiamo le righe in batch e nel mezzo NON vogliamo che un focus su una
  // tab ricarichi un view stale che poi sovrascrive le righe nuove).
  const refreshLockRef = React.useRef(0);

  const repo = React.useMemo(() => {
    if (!repoRef.current) repoRef.current = getRepository();
    return repoRef.current;
  }, []);

  /** Crea i movimenti che i ricorrenti dovevano già aver prodotto.
   *
   *  Gira dopo OGNI load (avvio, refresh-on-focus, ritorno online), che è
   *  quanto basta perché non esiste un server a fare da sveglia: il momento in
   *  cui l'utente guarda l'app è l'unico in cui il movimento deve esserci.
   *
   *  Non produce mai date future — quello lo garantisce `dueDates` — quindi
   *  non possono più esistere righe "previste" che sporcano un saldo.
   *
   *  Se la scrittura fallisce si prosegue con i dati caricati: peggio di un
   *  movimento in ritardo c'è solo un'app che non si apre. Al giro dopo si
   *  riprova, e siccome il calcolo parte da ciò che esiste davvero, ripetere
   *  non duplica nulla (l'indice unico (series_id, date) è la rete di
   *  sicurezza contro due dispositivi che generano la stessa occorrenza). */
  const materializeDue = React.useCallback(
    async (data: AppState): Promise<AppState> => {
      const work = pendingWork(data.recurringRules, data.transactions);
      if (work.length === 0) return data;
      const now = new Date().toISOString();
      const created: Transaction[] = work.map((w) => ({
        id: uuid(),
        date: w.date,
        kind: w.kind,
        accountId: w.accountId,
        categoryId: w.categoryId,
        vendorId: w.vendorId,
        vendor: w.vendor,
        amount: w.amount,
        notes: w.notes,
        checked: false,
        // NON pianificato: nasce il giorno in cui è realmente dovuto, quindi è
        // un movimento reale a tutti gli effetti.
        planned: false,
        seriesId: w.ruleId,
        createdAt: now,
        updatedAt: now,
      }));
      try {
        await repo.bulkInsertTransactions(created);
        return { ...data, transactions: [...created, ...data.transactions] };
      } catch (e) {
        console.error("[recurring] generazione occorrenze fallita:", e);
        return data;
      }
    },
    [repo]
  );

  const refresh = React.useCallback(async () => {
    const data = await materializeDue(await repo.load());
    setState(data);
  }, [repo, materializeDue]);

  const defaultAccountId = React.useCallback(() => {
    // NON facciamo fallback all'uuid legacy PRIMARY_ACCOUNT_ID: in multi-tenant
    // appartiene al primo utente e usarlo come default per altri utenti
    // provocherebbe FK violation o cross-reference cross-utente. Se accounts
    // è vuoto (impossibile dopo bootstrapNewUser), ritorniamo "" → la mutation
    // fallirà al DB con un errore chiaro invece di scrivere su un account altrui.
    return state.accounts[0]?.id ?? "";
  }, [state.accounts]);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      // 1. PRIMA ciò che è già sul dispositivo. `load()` qui sotto aspetta il
      //    cloud — scaricare e decifrare migliaia di righe sono secondi a
      //    schermo vuoto, e un'app che non mostra niente sembra rotta. I dati
      //    locali sono gli stessi che si vedranno dopo.
      //    ⚠️ Senza `materializeDue`: quella SCRIVE (crea le occorrenze dei
      //    ricorrenti scadute) e non deve partire due volte. Se ne occupa il
      //    caricamento completo un istante dopo.
      try {
        const fast = await repo.loadFast?.();
        if (fast && mounted) {
          setState(fast);
          setReady(true);
        }
      } catch {
        /* la via veloce è un di più: se manca, si aspetta load() come prima */
      }
      // 2. POI l'allineamento col cloud, che sostituisce quanto sopra.
      try {
        const data = await materializeDue(await repo.load());
        if (mounted) {
          setState(data);
          setReady(true);
        }
      } catch (e) {
        console.error("Errore inizializzazione storage:", e);
        // ⚠️ Un caricamento fallito perché le chiavi non ci sono NON è un
        // errore come gli altri: i dati sono al loro posto e l'utente può
        // rimediare da solo. Distinguerlo qui è ciò che permette all'app di
        // dirlo, invece di mostrarsi vuota come se non ci fosse niente.
        if (mounted) {
          if (e instanceof KeysLockedError) setKeysLocked(true);
          setReady(true);
        }
      }
    })();
    return () => {
      mounted = false;
    };
    // materializeDue è una useCallback su [repo], e repo è una useMemo senza
    // deps: entrambi stabili per tutta la vita del provider → l'effetto resta
    // "una volta sola", come prima.
  }, [repo, materializeDue]);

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
      // Skippa quando c'è un'operazione di mutation a lotti in corso
      // (vedi refreshLockRef): un refresh nel mezzo causa duplicati/perdite.
      if (refreshLockRef.current > 0) return;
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

  // REALTIME (multi-dispositivo): mi iscrivo alle modifiche delle MIE righe su
  // Supabase (le RLS `fv user select` filtrano gli eventi per-utente; anche se
  // non filtrassero, il refresh ricarica solo i dati propri → nessun leak).
  // Un cambiamento da un altro dispositivo innesca un refresh DEBOUNCED (1.5s):
  // in nativo passa da flush+pull del SyncRepository, sul web da un reload. Le
  // proprie scritture generano un refresh innocuo (idempotente). Rispetta il
  // lock dei bulk (refreshLockRef). Solo per repo remoti (Supabase).
  React.useEffect(() => {
    if (!ready || !repo.isRemote) return;
    if (typeof window === "undefined") return;
    const supabase = createClient();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    const scheduleRefresh = () => {
      if (refreshLockRef.current > 0) return;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(async () => {
        if (refreshLockRef.current > 0) return;
        try {
          const data = await repo.load();
          setState(data);
        } catch (e) {
          console.warn("[store] realtime refresh failed:", e);
        }
      }, 1500);
    };
    const tables = [
      "accounts",
      "categories",
      "vendors",
      "budgets",
      "investment_portfolios",
      "investment_assets",
      "transactions",
      "investment_transactions",
      "scan_memory",
      "recurring_rules",
    ];
    (async () => {
      // IMPORTANTE: autentica la connessione Realtime col JWT dell'utente PRIMA
      // di iscriverti. Senza, la connessione è anon e le RLS strict non
      // consegnano ALCUN evento (verificato). supabase-js di solito lo fa da
      // sé al login, ma lo forziamo per evitare corse all'avvio.
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session?.access_token) {
          await supabase.realtime.setAuth(session.access_token);
        }
      } catch {
        /* best-effort: senza token riceveremo solo il refresh-on-focus */
      }
      if (cancelled) return;
      const ch = supabase.channel("fv-sync");
      for (const table of tables) {
        ch.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          scheduleRefresh
        );
      }
      ch.subscribe();
      channel = ch;
    })();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (channel) supabase.removeChannel(channel);
    };
  }, [ready, repo]);

  // ---- Accounts ----
  const addAccount: StoreContextValue["addAccount"] = async (input) => {
    const nowIso = new Date().toISOString();
    const a: Account = {
      id: uuid(),
      name: input.name.trim(),
      color: input.color,
      initialBalance: input.initialBalance ?? 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await repo.upsertAccount(a);
    setState((s) => ({ ...s, accounts: [...s.accounts, a] }));
    return a;
  };

  const updateAccount: StoreContextValue["updateAccount"] = async (a) => {
    // Timbra l'ora di modifica (LWW multi-dispositivo): vince la più recente.
    const next = { ...a, updatedAt: new Date().toISOString() };
    await repo.upsertAccount(next);
    setState((s) => ({
      ...s,
      accounts: s.accounts.map((x) => (x.id === next.id ? next : x)),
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
    const nowIso = new Date().toISOString();
    const c: Category = {
      id: uuid(),
      name: input.name.trim(),
      kind: input.kind,
      parentId: input.parentId ?? null,
      color: input.color ?? null,
      icon: input.icon ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await repo.upsertCategory(c);
    setState((s) => ({ ...s, categories: [...s.categories, c] }));
    return c;
  };

  const updateCategory: StoreContextValue["updateCategory"] = async (c) => {
    const next = { ...c, updatedAt: new Date().toISOString() };
    await repo.upsertCategory(next);
    setState((s) => ({
      ...s,
      categories: s.categories.map((x) => (x.id === next.id ? next : x)),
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
    // Doppia passata per supportare le sotto-categorie via colonna "Padre":
    // 1) Crea i top-level (parent vuoto o non risolvibile)
    // 2) Crea le sotto-cat usando l'id del padre risolto per nome
    //
    // Lookup case-insensitive sul nome + kind. Considera sia i padri già
    // esistenti nel DB sia quelli appena creati nella passata 1.
    const trimmed = items
      .map((i) => ({
        name: i.name.trim(),
        kind: i.kind,
        color: i.color?.trim() || undefined,
        parent: i.parent?.trim() || undefined,
      }))
      .filter((i) => i.name.length > 0);

    // Mappa "kind:nome_lower" → category esistente (top-level)
    const existingTopByKey = new Map<string, Category>();
    for (const c of state.categories) {
      if (!c.parentId) {
        existingTopByKey.set(`${c.kind}:${c.name.toLowerCase()}`, c);
      }
    }

    // PASS 1: top-level. Una riga è top-level se non ha parent O se il parent
    // referenziato non risolverà (lo capiamo dopo). Per ora, mettiamo come
    // top-level tutto ciò che non ha parent. Le sotto-cat vanno alla pass 2.
    const topLevel: Category[] = [];
    const subCandidates: Array<{
      row: (typeof trimmed)[number];
      parentKey: string;
    }> = [];
    for (const i of trimmed) {
      if (!i.parent) {
        topLevel.push({
          id: uuid(),
          name: i.name,
          kind: i.kind,
          parentId: null,
          color: i.color ?? null,
          icon: null,
          createdAt: now,
          updatedAt: now,
        });
      } else {
        subCandidates.push({
          row: i,
          parentKey: `${i.kind}:${i.parent.toLowerCase()}`,
        });
      }
    }

    const insertedTop = topLevel.length
      ? await repo.bulkInsertCategories(topLevel)
      : [];
    // Aggiorna lo stato locale subito così la pass 2 vede i nuovi padri.
    let workingState = state;
    if (insertedTop.length) {
      workingState = {
        ...state,
        categories: [...state.categories, ...insertedTop],
      };
      // Aggiorna pure la mappa per il lookup della pass 2
      for (const c of insertedTop) {
        if (!c.parentId) {
          existingTopByKey.set(`${c.kind}:${c.name.toLowerCase()}`, c);
        }
      }
    }

    // PASS 2: sotto-categorie. Per ognuna, trova il padre (esistente o appena
    // creato). Se non trovato, fallback a top-level (così la riga non si perde).
    // Color: se non specificato, eredita dal padre.
    const subs: Category[] = [];
    for (const { row, parentKey } of subCandidates) {
      const parent = existingTopByKey.get(parentKey);
      subs.push({
        id: uuid(),
        name: row.name,
        kind: row.kind,
        parentId: parent?.id ?? null,
        // Se non ho color esplicito ed esiste un padre, eredito il suo colore.
        color: row.color ?? parent?.color ?? null,
        icon: null,
        createdAt: now,
        updatedAt: now,
      });
    }
    const insertedSub = subs.length ? await repo.bulkInsertCategories(subs) : [];

    const allInserted = [...insertedTop, ...insertedSub];
    if (allInserted.length) {
      setState((s) => ({
        ...s,
        categories: [...s.categories, ...allInserted],
      }));
    }
    // Workaround unused warning su workingState quando subs è vuoto
    void workingState;
    return allInserted.length;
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
    const nowIso = new Date().toISOString();
    const v: Vendor = {
      id: uuid(),
      name: trimmed,
      color: input.color ?? null,
      icon: input.icon ?? null,
      notes: input.notes ?? null,
      isSystem: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await repo.upsertVendor(v);
    setState((s) => ({ ...s, vendors: [...s.vendors, v] }));
    return v;
  };

  const updateVendor: StoreContextValue["updateVendor"] = async (v) => {
    // Il sistema-vendor non può cambiare nome. Lo riconosco da `isSystem`
    // (per supporto multi-utente: ogni utente ha il suo, con uuid diverso).
    const existing = state.vendors.find((x) => x.id === v.id);
    if (existing?.isSystem && v.name !== existing.name) {
      throw new Error(
        `Non puoi rinominare il fornitore di sistema "${existing.name}".`
      );
    }
    const next = { ...v, updatedAt: new Date().toISOString() };
    await repo.upsertVendor(next);
    setState((s) => ({
      ...s,
      vendors: s.vendors.map((x) => (x.id === next.id ? next : x)),
      // Denormalizza il nome nelle transactions collegate.
      transactions: s.transactions.map((t) =>
        t.vendorId === next.id ? { ...t, vendor: next.name } : t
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
        updatedAt: now,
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
    const target = state.vendors.find((v) => v.id === id);
    if (target?.isSystem) {
      throw new Error(
        `Non puoi eliminare il fornitore di sistema "${target.name}".`
      );
    }
    const systemVendorId = getSystemVendorId(state.vendors);
    const systemVendorName =
      state.vendors.find((v) => v.id === systemVendorId)?.name ?? "Sconosciuto";
    await repo.deleteVendor(id);
    setState((s) => ({
      ...s,
      vendors: s.vendors.filter((v) => v.id !== id),
      // I movimenti collegati passano al sistema-vendor dell'utente.
      transactions: s.transactions.map((t) =>
        t.vendorId === id
          ? { ...t, vendorId: systemVendorId, vendor: systemVendorName }
          : t
      ),
    }));
  };

  // ---- Transactions ----
  const addTransaction: StoreContextValue["addTransaction"] = async (input) => {
    const now = new Date().toISOString();
    // Risolvi il nome del vendor: prima prova quello passato esplicitamente,
    // poi cerca per id, sennò fallback al "Sconosciuto" dell'utente corrente.
    const vendorId = input.vendorId ?? getSystemVendorId(state.vendors);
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

  const bulkAddTransactions: StoreContextValue["bulkAddTransactions"] = async (
    inputs
  ) => {
    if (!inputs.length) return 0;
    const now = new Date().toISOString();
    const fallbackAccountId = defaultAccountId();
    // Snapshot degli id già presenti: il batch è atomico, non c'è il rischio
    // di inserire un id "che esiste già nello state" (id sono uuid freschi
    // generati qui), però tengo la set di sicurezza per dedup interno al
    // batch nel caso l'utente accidentalmente passi due righe identiche.
    const seenIds = new Set<string>();
    const fallbackVendorId = getSystemVendorId(state.vendors);
    const built: Transaction[] = [];
    for (const input of inputs) {
      const vendorId = input.vendorId ?? fallbackVendorId;
      const vendor =
        input.vendor ??
        state.vendors.find((v) => v.id === vendorId)?.name ??
        "Sconosciuto";
      const id = uuid();
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      built.push({
        ...input,
        vendorId,
        vendor,
        accountId: input.accountId ?? fallbackAccountId,
        id,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (!built.length) return 0;
    refreshLockRef.current++;
    try {
      const inserted = await repo.bulkInsertTransactions(built);
      // Re-load completo dal repo: in remote mode è la fonte di verità
      // (gestisce eventuali righe rifiutate da RLS, vincoli, ecc.) e ci
      // protegge da inconsistenze state↔DB su file molto grandi.
      if (repo.isRemote) {
        const data = await repo.load();
        setState(data);
      } else {
        setState((s) => ({
          ...s,
          transactions: [...inserted, ...s.transactions],
        }));
      }
      return inserted.length;
    } finally {
      refreshLockRef.current = Math.max(0, refreshLockRef.current - 1);
    }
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

  const bulkDeleteTransactions: StoreContextValue["bulkDeleteTransactions"] =
    async (ids) => {
      if (!ids.length) return 0;
      refreshLockRef.current++;
      try {
        const removed = await repo.bulkDeleteTransactions(ids);
        const idSet = new Set(ids);
        setState((s) => ({
          ...s,
          transactions: s.transactions.filter((t) => !idSet.has(t.id)),
        }));
        return removed;
      } finally {
        refreshLockRef.current = Math.max(0, refreshLockRef.current - 1);
      }
    };

  const bulkUpdateTransactions: StoreContextValue["bulkUpdateTransactions"] =
    async (ids, changes) => {
      if (!ids.length) return 0;
      refreshLockRef.current++;
      try {
        // Auto-denormalizza vendor name se solo vendorId è cambiato
        const resolvedChanges = { ...changes };
        if (
          changes.vendorId !== undefined &&
          changes.vendor === undefined
        ) {
          const v = state.vendors.find((x) => x.id === changes.vendorId);
          if (v) resolvedChanges.vendor = v.name;
        }
        const count = await repo.bulkUpdateTransactions(ids, resolvedChanges);
        const idSet = new Set(ids);
        const now = new Date().toISOString();
        setState((s) => ({
          ...s,
          transactions: s.transactions.map((t) =>
            idSet.has(t.id)
              ? {
                  ...t,
                  ...(resolvedChanges.categoryId !== undefined && {
                    categoryId: resolvedChanges.categoryId,
                  }),
                  ...(resolvedChanges.vendorId !== undefined && {
                    vendorId: resolvedChanges.vendorId,
                  }),
                  ...(resolvedChanges.vendor !== undefined && {
                    vendor: resolvedChanges.vendor,
                  }),
                  ...(resolvedChanges.accountId !== undefined && {
                    accountId: resolvedChanges.accountId,
                  }),
                  ...(resolvedChanges.checked !== undefined && {
                    checked: resolvedChanges.checked,
                  }),
                  ...(resolvedChanges.amount !== undefined && {
                    amount: resolvedChanges.amount,
                  }),
                  ...(resolvedChanges.notes !== undefined && {
                    notes: resolvedChanges.notes,
                  }),
                  updatedAt: now,
                }
              : t
          ),
        }));
        return count;
      } finally {
        refreshLockRef.current = Math.max(0, refreshLockRef.current - 1);
      }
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
    const nowIso = new Date().toISOString();
    const entry: BudgetEntry = existing
      ? { ...existing, period: per, amount, updatedAt: nowIso }
      : {
          id: uuid(),
          monthKey,
          period: per,
          accountId,
          categoryId,
          amount,
          updatedAt: nowIso,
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

  // ---- Movimenti ricorrenti (regole) ----
  // Creare un ricorrente NON scrive movimenti futuri: scrive la regola e poi
  // materializza subito solo ciò che è già dovuto (se la data di partenza è nel
  // passato, il recupero arretrato parte da qui invece che al prossimo avvio).
  const addRecurringRule: StoreContextValue["addRecurringRule"] = async (
    input
  ) => {
    const nowIso = new Date().toISOString();
    const rule: RecurringRule = {
      id: uuid(),
      kind: input.kind,
      accountId: input.accountId || defaultAccountId(),
      categoryId: input.categoryId ?? null,
      vendorId: input.vendorId ?? null,
      vendor:
        input.vendor ??
        state.vendors.find((v) => v.id === input.vendorId)?.name ??
        "",
      amount: input.amount,
      notes: input.notes ?? "",
      frequency: input.frequency,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await repo.upsertRecurringRule(rule);
    const next = await materializeDue({
      ...state,
      recurringRules: [...state.recurringRules, rule],
    });
    setState(next);
    return rule;
  };

  const updateRecurringRule: StoreContextValue["updateRecurringRule"] = async (
    rule
  ) => {
    // updatedAt timbrato all'edit: è la chiave della LWW per-riga.
    const updated: RecurringRule = {
      ...rule,
      updatedAt: new Date().toISOString(),
    };
    await repo.upsertRecurringRule(updated);
    // I movimenti GIÀ generati restano com'erano: sono spese avvenute con quei
    // valori. La modifica vale da qui in avanti — che è anche l'unico
    // comportamento possibile senza riscrivere lo storico.
    const next = await materializeDue({
      ...state,
      recurringRules: state.recurringRules.map((r) =>
        r.id === updated.id ? updated : r
      ),
    });
    setState(next);
  };

  const deleteRecurringRule: StoreContextValue["deleteRecurringRule"] = async (
    id
  ) => {
    await repo.deleteRecurringRule(id);
    setState((s) => ({
      ...s,
      recurringRules: s.recurringRules.filter((r) => r.id !== id),
      // I movimenti generati sopravvivono, solo scollegati dalla regola.
      transactions: s.transactions.map((t) =>
        t.seriesId === id ? { ...t, seriesId: null } : t
      ),
    }));
  };

  // ---- Scan memory (apprendimento scansione scontrini) ----
  const learnScanChoice: StoreContextValue["learnScanChoice"] = async (input) => {
    const nowIso = new Date().toISOString();
    const entries: ScanMemory[] = [];
    for (const fingerprint of input.fingerprints) {
      const existing = state.scanMemory.find((m) => m.fingerprint === fingerprint);
      const entry: ScanMemory = {
        id: existing?.id ?? uuid(),
        fingerprint,
        vendorId: input.vendorId,
        categoryId: input.categoryId,
        accountId: input.accountId,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso, // LWW multi-dispositivo: vince l'ultima scelta
      };
      await repo.upsertScanMemory(entry);
      entries.push(entry);
    }
    if (!entries.length) return;
    setState((s) => {
      const fps = new Set(entries.map((e) => e.fingerprint));
      return {
        ...s,
        scanMemory: [
          ...s.scanMemory.filter((m) => !fps.has(m.fingerprint)),
          ...entries,
        ],
      };
    });
  };

  // ---- Investments ----
  const addPortfolio: StoreContextValue["addPortfolio"] = async (input) => {
    const nowIso = new Date().toISOString();
    const p: Portfolio = {
      id: uuid(),
      name: input.name.trim(),
      note: input.note ?? null,
      color: input.color ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await repo.upsertPortfolio(p);
    setState((s) => ({ ...s, portfolios: [...s.portfolios, p] }));
    return p;
  };

  const updatePortfolio: StoreContextValue["updatePortfolio"] = async (p) => {
    const next = { ...p, updatedAt: new Date().toISOString() };
    await repo.upsertPortfolio(next);
    setState((s) => ({
      ...s,
      portfolios: s.portfolios.map((x) => (x.id === next.id ? next : x)),
    }));
  };

  const deletePortfolio: StoreContextValue["deletePortfolio"] = async (id) => {
    await repo.deletePortfolio(id);
    if (repo.isRemote) {
      await refresh();
    } else {
      setState((s) => {
        const txIds = new Set(
          s.investmentTransactions.filter((t) => t.portfolioId === id).map((t) => t.id)
        );
        return {
          ...s,
          portfolios: s.portfolios.filter((p) => p.id !== id),
          investmentTransactions: s.investmentTransactions.filter((t) => t.portfolioId !== id),
          transactions: s.transactions.filter(
            (t) => !t.investmentTxId || !txIds.has(t.investmentTxId)
          ),
        };
      });
    }
  };

  const addInvestmentTransaction: StoreContextValue["addInvestmentTransaction"] = async (input) => {
    const now = new Date().toISOString();
    // 1) Risolvi/crea asset (match per symbol case-insensitive)
    let asset = state.investmentAssets.find(
      (a) => a.symbol.toLowerCase() === input.asset.symbol.toLowerCase()
    );
    if (!asset) {
      asset = {
        id: uuid(),
        symbol: input.asset.symbol,
        name: input.asset.name,
        assetType: input.asset.assetType ?? null,
        currency: input.asset.currency,
        exchange: input.asset.exchange ?? null,
        lastPrice: input.asset.livePrice ?? null,
        lastPriceAt: input.asset.livePrice != null ? now : null,
        manualPrice: null,
        manualPriceAt: null,
        isin: input.asset.isin ?? null,
        createdAt: now,
        updatedAt: now,
      };
      asset = await repo.upsertInvestmentAsset(asset);
    } else {
      // Self-heal dell'asset esistente: prezzo live fresco (cache, niente bump
      // updatedAt — stessa semantica di applyQuotes) e ISIN se prima mancava
      // (edit vero → bump updatedAt per il LWW multi-dispositivo).
      const heal: Partial<InvestmentAsset> = {};
      if (input.asset.livePrice != null) {
        heal.lastPrice = input.asset.livePrice;
        heal.lastPriceAt = now;
      }
      if (input.asset.isin && !asset.isin) {
        heal.isin = input.asset.isin;
        heal.updatedAt = now;
      }
      if (Object.keys(heal).length) {
        asset = await repo.upsertInvestmentAsset({ ...asset, ...heal });
      }
    }

    // 2) Costruisci il trade. Gli investimenti sono gestiti A PARTE: niente
    //    categoria né fornitore (la cassa è già esclusa da spese/budget via
    //    isInvestmentCash).
    const trade: InvestmentTransaction = {
      id: uuid(),
      portfolioId: input.portfolioId,
      assetId: asset.id,
      side: input.side,
      date: input.date,
      quantity: input.quantity,
      price: input.price,
      fees: input.fees,
      fxRate: input.fxRate,
      accountId: input.accountId,
      categoryId: null,
      vendorId: null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };

    // 3) Movimento di cassa collegato. `vendor` (nome denormalizzato) = nome
    //    dell'asset: è il titolo della riga nei Movimenti (+ badge Investimento).
    const gross = input.quantity * input.price;
    const cashBase = (input.side === "buy" ? gross + input.fees : gross - input.fees) * input.fxRate;
    const cash: Transaction = {
      id: uuid(),
      date: input.date,
      kind: input.side === "buy" ? "expense" : "income",
      accountId: input.accountId,
      categoryId: null,
      vendorId: null,
      vendor: input.asset.name,
      amount: Math.abs(cashBase),
      notes: input.notes ?? null,
      checked: false,
      receiptImage: null,
      planned: false,
      seriesId: null,
      investmentTxId: trade.id,
      createdAt: now,
      updatedAt: now,
    };

    await repo.upsertInvestmentTransaction(trade, cash);
    if (repo.isRemote) {
      await refresh();
    } else {
      setState((s) => ({
        ...s,
        investmentAssets: s.investmentAssets.some((a) => a.id === asset!.id)
          ? s.investmentAssets.map((a) => (a.id === asset!.id ? asset! : a))
          : [...s.investmentAssets, asset!],
        investmentTransactions: [trade, ...s.investmentTransactions],
        transactions: [cash, ...s.transactions],
      }));
    }
    return trade;
  };

  const updateInvestmentTransaction: StoreContextValue["updateInvestmentTransaction"] = async (input) => {
    const existing = state.investmentTransactions.find((t) => t.id === input.id);
    if (!existing) return undefined;
    const now = new Date().toISOString();
    // Riuso il movimento di cassa collegato (stesso id) così l'upsert lo AGGIORNA
    // invece di crearne uno nuovo.
    const existingCash = state.transactions.find(
      (t) => t.investmentTxId === input.id
    );

    // Gestione A PARTE: l'edit normalizza a null anche i trade storici che
    // avevano categoria/fornitore.
    const trade: InvestmentTransaction = {
      ...existing,
      side: input.side,
      date: input.date,
      quantity: input.quantity,
      price: input.price,
      fees: input.fees,
      fxRate: input.fxRate,
      accountId: input.accountId,
      categoryId: null,
      vendorId: null,
      notes: input.notes ?? null,
      updatedAt: now,
    };

    const gross = input.quantity * input.price;
    const cashBase =
      (input.side === "buy" ? gross + input.fees : gross - input.fees) *
      input.fxRate;
    const assetName =
      state.investmentAssets.find((a) => a.id === existing.assetId)?.name ?? "";
    const cash: Transaction = {
      id: existingCash?.id ?? uuid(),
      date: input.date,
      kind: input.side === "buy" ? "expense" : "income",
      accountId: input.accountId,
      categoryId: null,
      vendorId: null,
      vendor: assetName,
      amount: Math.abs(cashBase),
      notes: input.notes ?? null,
      checked: existingCash?.checked ?? false,
      receiptImage: existingCash?.receiptImage ?? null,
      planned: false,
      seriesId: null,
      investmentTxId: trade.id,
      createdAt: existingCash?.createdAt ?? now,
      updatedAt: now,
    };

    await repo.upsertInvestmentTransaction(trade, cash);
    if (repo.isRemote) {
      await refresh();
    } else {
      setState((s) => ({
        ...s,
        investmentTransactions: s.investmentTransactions.map((t) =>
          t.id === trade.id ? trade : t
        ),
        transactions: s.transactions.some((t) => t.id === cash.id)
          ? s.transactions.map((t) => (t.id === cash.id ? cash : t))
          : [cash, ...s.transactions],
      }));
    }
    return trade;
  };

  const deleteInvestmentTransaction: StoreContextValue["deleteInvestmentTransaction"] = async (id) => {
    await repo.deleteInvestmentTransaction(id);
    setState((s) => ({
      ...s,
      investmentTransactions: s.investmentTransactions.filter((t) => t.id !== id),
      transactions: s.transactions.filter((t) => t.investmentTxId !== id),
    }));
  };

  const setManualPrice: StoreContextValue["setManualPrice"] = async (assetId, price) => {
    const asset = state.investmentAssets.find((a) => a.id === assetId);
    if (!asset) return;
    const updated: InvestmentAsset = {
      ...asset,
      manualPrice: price,
      manualPriceAt: price != null ? new Date().toISOString() : null,
    };
    await repo.upsertInvestmentAsset(updated);
    setState((s) => ({
      ...s,
      investmentAssets: s.investmentAssets.map((a) => (a.id === assetId ? updated : a)),
    }));
  };

  const updateInvestmentAsset: StoreContextValue["updateInvestmentAsset"] = async (
    asset
  ) => {
    // Edit utente (es. ISIN): timbra updatedAt (LWW multi-dispositivo).
    const next = { ...asset, updatedAt: new Date().toISOString() };
    await repo.upsertInvestmentAsset(next);
    setState((s) => ({
      ...s,
      investmentAssets: s.investmentAssets.map((a) => (a.id === next.id ? next : a)),
    }));
  };

  // Costo medio (buy) di un asset dai suoi trade: riferimento di plausibilità
  // per le quote live (ordine di grandezza — non serve la precisione del P&L).
  const avgBuyCost = (assetId: string): number | null => {
    let qty = 0;
    let cost = 0;
    for (const t of state.investmentTransactions) {
      if (t.assetId !== assetId || t.side !== "buy") continue;
      qty += t.quantity;
      cost += t.quantity * t.price + (t.fees ?? 0);
    }
    return qty > 0 ? cost / qty : null;
  };

  const applyQuotes: StoreContextValue["applyQuotes"] = async (quotes) => {
    const now = new Date().toISOString();
    const bySymbol = new Map(quotes.map((q) => [q.symbol.toLowerCase(), q.price]));
    const updated: InvestmentAsset[] = [];
    for (const a of state.investmentAssets) {
      const price = bySymbol.get(a.symbol.toLowerCase());
      if (price == null || !Number.isFinite(price) || price <= 0) continue;
      // GUARDIA anti-quote-sballata (difesa in profondità: la causa vera è nel
      // route quote, che ora per gli ISIN non usa più TD). Riferimento = COSTO
      // MEDIO (stabile, dai trade), NON lastPrice: se ancorassi a lastPrice, un
      // 399,99 già "incastrato" impedirebbe pure di TORNARE al prezzo giusto
      // (il calo >×4 verrebbe scartato). Margine largo (×15) per non toccare i
      // guadagni reali; oltre = quasi certo garbage → scartato.
      const base = avgBuyCost(a.id);
      if (base != null && base > 0 && (price > base * 15 || price < base / 15)) {
        continue;
      }
      updated.push({ ...a, lastPrice: price, lastPriceAt: now });
    }
    if (!updated.length) return;
    await Promise.all(updated.map((a) => repo.upsertInvestmentAsset(a)));
    setState((s) => ({
      ...s,
      investmentAssets: s.investmentAssets.map(
        (a) => updated.find((u) => u.id === a.id) ?? a
      ),
    }));
  };

  const value: StoreContextValue = {
    ...state,
    ready,
    keysLocked,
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
    bulkAddTransactions,
    updateTransaction,
    toggleCheck,
    deleteTransaction,
    bulkDeleteTransactions,
    bulkUpdateTransactions,
    deleteTransactionsByVendor,
    setBudget,
    deleteBudget,
    learnScanChoice,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    addPortfolio,
    updatePortfolio,
    deletePortfolio,
    addInvestmentTransaction,
    updateInvestmentTransaction,
    deleteInvestmentTransaction,
    setManualPrice,
    updateInvestmentAsset,
    applyQuotes,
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
