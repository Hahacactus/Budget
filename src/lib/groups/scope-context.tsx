"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";
import type { StoreContextValue } from "@/lib/store-types";
import type { Category, Transaction } from "@/lib/types";
import {
  listMyGroups,
  listMembers,
  type Group,
  type GroupMember,
} from "./client";
import { fetchGroupSharedData, type GroupSharedData } from "./shared-data";
import { loadGroupProfiles } from "@/lib/profile/store";
import { GroupKeyPendingError } from "./group-crypto";
import {
  listEditableAccountIds,
  listAccountCategories,
  addSharedTransaction,
  deleteSharedTransaction,
} from "./shared-edit";

// =============================================================================
// Scope "persona" della condivisione — il selettore [I miei | <nome> | Insieme]
// =============================================================================
// Un solo provider tiene: gruppo+membri (con refresh Realtime → il collegamento
// si vede in tempo reale), il dataset condiviso (fetch pigro+cache, refresh su
// focus) e lo scope scelto. `useScopedStore()` restituisce lo store con gli
// ARRAY SOSTITUITI in base allo scope: le pagine continuano a leggere la
// stessa shape e si ricalcolano da sole. I dati altrui NON entrano mai nel
// repo locale: le uniche scritture permesse passano dalle RPC fv_* (conti con
// permesso 'edit'); le altre mutazioni diventano no-op negli scope condivisi.
// =============================================================================

export type SharedScope = "mine" | "all" | string; // string = uid del co-membro

const shortLabel = (email: string) => email.split("@")[0];

export interface SharedScopeValue {
  /** true quando siamo in modalità remota e c'è un gruppo con altri membri. */
  enabled: boolean;
  loadingGroups: boolean;
  group: Group | null;
  members: GroupMember[];
  /** Co-membri (≠ me): le voci dello switcher. */
  others: GroupMember[];
  myUid: string | null;
  scope: SharedScope;
  setScope: (s: SharedScope) => void;
  shared: GroupSharedData | null;
  loadingShared: boolean;
  sharedError: string | null;
  editableAccountIds: Set<string>;
  /** Categorie del PROPRIETARIO per ogni conto condiviso modificabile (già
   *  senza le nascoste): alimentano il form movimento. */
  categoriesByEditableAccount: Map<string, Category[]>;
  refreshMembership: () => Promise<void>;
  refreshShared: () => Promise<void>;
  /** Aggiunge un movimento su un conto condiviso (RPC) e aggiorna la cache. */
  addShared: (input: {
    accountId: string;
    kind: "income" | "expense";
    amount: number;
    date: string;
    categoryId?: string | null;
    notes?: string | null;
  }) => Promise<void>;
  /** Elimina un movimento condiviso (RPC) e aggiorna la cache. */
  deleteShared: (txId: string) => Promise<void>;
  labelOf: (uid: string) => string;
}

const DISABLED: SharedScopeValue = {
  enabled: false,
  loadingGroups: false,
  group: null,
  members: [],
  others: [],
  myUid: null,
  scope: "mine",
  setScope: () => {},
  shared: null,
  loadingShared: false,
  sharedError: null,
  editableAccountIds: new Set(),
  categoriesByEditableAccount: new Map(),
  refreshMembership: async () => {},
  refreshShared: async () => {},
  addShared: async () => {},
  deleteShared: async () => {},
  labelOf: (uid) => uid,
};

const ScopeContext = React.createContext<SharedScopeValue>(DISABLED);

export function SharedScopeProvider({ children }: { children: React.ReactNode }) {
  const store = useStore();
  const remote = store.isRemote;
  const [myUid, setMyUid] = React.useState<string | null>(null);
  const [group, setGroup] = React.useState<Group | null>(null);
  const [members, setMembers] = React.useState<GroupMember[]>([]);
  const [loadingGroups, setLoadingGroups] = React.useState(remote);
  const [scope, setScopeRaw] = React.useState<SharedScope>("mine");
  const [shared, setShared] = React.useState<GroupSharedData | null>(null);
  const [loadingShared, setLoadingShared] = React.useState(false);
  const [sharedError, setSharedError] = React.useState<string | null>(null);
  const [editableAccountIds, setEditableAccountIds] = React.useState<Set<string>>(
    new Set()
  );
  const [categoriesByEditableAccount, setCatsByAccount] = React.useState<
    Map<string, Category[]>
  >(new Map());
  const groupIdRef = React.useRef<string | null>(null);
  // Le chiavi dei conti condivisi, aperte dall'ultimo `refreshShared`. In un
  // ref e non nello stato: servono dentro un callback al momento della
  // scrittura, non al render, e un render in più per una Map di chiavi
  // crittografiche non serve a nessuno.
  const accountKeysRef = React.useRef<Map<string, CryptoKey>>(new Map());

  const refreshMembership = React.useCallback(async () => {
    if (!remote) return;
    try {
      const gs = await listMyGroups();
      const g = gs[0] ?? null; // v1: un gruppo principale per utente
      groupIdRef.current = g?.id ?? null;
      setGroup(g);
      if (!g) {
        setMembers([]);
        return;
      }
      const base = await listMembers(g.id);
      // Nome e foto si uniscono QUI, una volta sola: da questo array passano
      // `labelOf`, lo switcher delle persone, il modulo dei movimenti condivisi
      // e le etichette dei conti altrui. Farlo in ogni punto significherebbe
      // vedere il nome in una schermata e l'email in quella accanto.
      // ⚠️ Best effort: i profili sono un di più, e se la chiamata fallisce si
      // continua a mostrare l'email — che è esattamente com'è oggi.
      let profili: Awaited<ReturnType<typeof loadGroupProfiles>> = [];
      try {
        profili = await loadGroupProfiles(g.id);
      } catch {
        profili = [];
      }
      const perUid = new Map(profili.map((p) => [p.userId, p]));
      setMembers(
        base.map((m) => ({
          ...m,
          username: perUid.get(m.user_id)?.username ?? null,
          photo: perUid.get(m.user_id)?.photo ?? null,
        }))
      );
    } catch (e) {
      console.warn("[sharing] membership load failed:", e);
    } finally {
      setLoadingGroups(false);
    }
  }, [remote]);

  const refreshShared = React.useCallback(async () => {
    const gid = groupIdRef.current;
    if (!remote || !gid) {
      setShared(null);
      setEditableAccountIds(new Set());
      setCatsByAccount(new Map());
      return;
    }
    setLoadingShared(true);
    setSharedError(null);
    try {
      const [data, ids] = await Promise.all([
        fetchGroupSharedData(gid),
        listEditableAccountIds(gid),
      ]);
      // Le chiavi dei conti servono a SCRIVERE: senza, un movimento aggiunto in
      // un conto condiviso partirebbe in chiaro.
      accountKeysRef.current = data.accountKeys;
      // Categorie del proprietario per i conti modificabili (per il form). I
      // nomi passano dal dizionario di gruppo: arrivano cifrati con la chiave
      // personale del proprietario, che non abbiamo.
      const cats = new Map<string, Category[]>();
      await Promise.all(
        ids.map(async (accountId) => {
          try {
            cats.set(accountId, await listAccountCategories(gid, accountId, data.labels));
          } catch {
            /* best-effort: il form degraderà a "nessuna categoria" */
          }
        })
      );
      setShared(data);
      setEditableAccountIds(new Set(ids));
      setCatsByAccount(cats);
    } catch (e) {
      console.warn("[sharing] shared data load failed:", e);
      // La chiave di gruppo che non è ancora arrivata NON è un problema di
      // rete: dirlo com'è evita di mandare l'utente a cercare un guasto.
      setSharedError(
        e instanceof GroupKeyPendingError
          ? "sharing.keyPending"
          : e instanceof Error
            ? e.message
            : String(e)
      );
    } finally {
      setLoadingShared(false);
    }
  }, [remote]);

  // Bootstrap: chi sono + gruppi; poi dataset condiviso se c'è un gruppo.
  React.useEffect(() => {
    if (!remote) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await createClient().auth.getUser();
        if (!cancelled) setMyUid(data.user?.id ?? null);
      } catch {
        /* non loggato: il layout è comunque dietro l'auth gate */
      }
      await refreshMembership();
      if (!cancelled) await refreshShared();
    })();
    return () => {
      cancelled = true;
    };
  }, [remote, refreshMembership, refreshShared]);

  // Realtime sulle tabelle gruppo: il collegamento (join/leave/condivisioni)
  // si riflette senza riaprire l'app. Debounce come lo StoreProvider.
  React.useEffect(() => {
    if (!remote || typeof window === "undefined") return;
    const supabase = createClient();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    const scheduleRefresh = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(async () => {
        await refreshMembership();
        await refreshShared();
      }, 1200);
    };
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session?.access_token) {
          await supabase.realtime.setAuth(session.access_token);
        }
      } catch {
        /* senza token resta il refresh su focus */
      }
      if (cancelled) return;
      const ch = supabase.channel("fv-sharing");
      for (const table of [
        "groups",
        "group_members",
        "group_shares",
        "group_share_category_exclusions",
      ]) {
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
  }, [remote, refreshMembership, refreshShared]);

  // I movimenti ALTRUI non arrivano via Realtime (le RLS strict non consegnano
  // righe di altri utenti): il dataset condiviso si rinfresca al ritorno in
  // foreground/focus — sufficiente e a costo zero.
  React.useEffect(() => {
    if (!remote || typeof window === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && groupIdRef.current) {
        void refreshShared();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [remote, refreshShared]);

  const others = React.useMemo(
    () => members.filter((m) => m.user_id !== myUid),
    [members, myUid]
  );

  // Se il gruppo sparisce (uscita/rimozione) lo scope torna ai miei dati.
  const enabled = remote && !!group && others.length > 0;
  React.useEffect(() => {
    if (!enabled && scope !== "mine") setScopeRaw("mine");
  }, [enabled, scope]);

  const setScope = React.useCallback(
    (s: SharedScope) => {
      setScopeRaw(s);
      // Cambio scope = l'utente vuole dati freschi: refresh best-effort.
      if (s !== "mine" && groupIdRef.current) void refreshShared();
    },
    [refreshShared]
  );

  const addShared: SharedScopeValue["addShared"] = React.useCallback(
    async (input) => {
      const gid = groupIdRef.current;
      if (!gid) throw new Error("no group");
      await addSharedTransaction(
        gid,
        input,
        accountKeysRef.current.get(input.accountId)
      );
      await refreshShared();
    },
    [refreshShared]
  );

  const deleteShared: SharedScopeValue["deleteShared"] = React.useCallback(
    async (txId) => {
      const gid = groupIdRef.current;
      if (!gid) throw new Error("no group");
      await deleteSharedTransaction(gid, txId);
      await refreshShared();
    },
    [refreshShared]
  );

  // Il nome scelto batte l'email, ovunque. Chi non l'ha scelto continua a
  // mostrare la parte davanti alla chiocciola, come prima.
  const labelOf = React.useCallback(
    (uid: string) => {
      const m = members.find((x) => x.user_id === uid);
      if (m?.username) return m.username;
      return m?.email ? shortLabel(m.email) : uid.slice(0, 8);
    },
    [members]
  );

  const value: SharedScopeValue = {
    enabled,
    loadingGroups,
    group,
    members,
    others,
    myUid,
    scope: enabled ? scope : "mine",
    setScope,
    shared,
    loadingShared,
    sharedError,
    editableAccountIds,
    categoriesByEditableAccount,
    refreshMembership,
    refreshShared,
    addShared,
    deleteShared,
    labelOf,
  };

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useSharedScope(): SharedScopeValue {
  return React.useContext(ScopeContext);
}

// =============================================================================
// useScopedStore — lo store con gli array sostituiti in base allo scope.
// =============================================================================

export interface ScopedStore extends StoreContextValue {
  scope: SharedScope;
  scopeEnabled: boolean;
  loadingScope: boolean;
  /** true se il movimento è modificabile nello scope corrente (mio, oppure
   *  su un conto condiviso con permesso 'edit'). */
  canEditTx: (t: Transaction) => boolean;
  /** true se il movimento è MIO (repo locale) e non di un altro membro. */
  isMineTx: (t: Transaction) => boolean;
}

const asyncNoop = async () => {};
const asyncZero = async () => 0;

/** Etichetta il nome col proprietario ("Contanti · anna"): badge ovunque il
 *  nome venga mostrato (righe, filtri, select) senza toccare i componenti. */
const withOwner = <T extends { name: string }>(item: T, label: string): T => ({
  ...item,
  name: `${item.name} · ${label}`,
});

export function useScopedStore(): ScopedStore {
  const store = useStore();
  const ctx = useSharedScope();

  return React.useMemo(() => {
    const base: ScopedStore = {
      ...store,
      scope: ctx.scope,
      scopeEnabled: ctx.enabled,
      loadingScope: ctx.loadingShared,
      canEditTx: () => true,
      isMineTx: () => true,
    };
    if (!ctx.enabled || ctx.scope === "mine") return base;

    const shared = ctx.shared;
    if (!shared) {
      // Scope condiviso ma dati non ancora arrivati: pagine vuote + spinner.
      return {
        ...base,
        accounts: [],
        transactions: [],
        categories: [],
        vendors: [],
        budgets: [],
        portfolios: [],
        investmentAssets: [],
        investmentTransactions: [],
        canEditTx: () => false,
        isMineTx: () => false,
      };
    }

    const memberScope = ctx.scope !== "all" ? ctx.scope : null;
    const pick = <T,>(rows: Array<{ ownerUid: string } & T>) =>
      memberScope ? rows.filter((r) => r.ownerUid === memberScope) : rows;

    const sharedAccounts = pick(shared.accounts).map((s) =>
      withOwner(s.account, ctx.labelOf(s.ownerUid))
    );
    const sharedTxs = pick(shared.transactions).map((s) => s.tx);
    const sharedPortfolios = pick(shared.portfolios).map((s) =>
      withOwner(s.portfolio, ctx.labelOf(s.ownerUid))
    );
    const sharedInvTxs = pick(shared.investmentTransactions).map((s) => s.tx);

    const myTxIds = new Set(store.transactions.map((t) => t.id));
    const isMineTx = (t: Transaction) =>
      ctx.scope === "all" && myTxIds.has(t.id);
    const canEditTx = (t: Transaction) =>
      isMineTx(t) || ctx.editableAccountIds.has(t.accountId);

    // Mutazioni: negli scope condivisi solo ciò che è consentito. Le righe MIE
    // (vista Insieme) usano il repo normale; quelle altrui passano dalle RPC
    // (delete su conti 'edit') o diventano no-op — cintura di sicurezza oltre
    // alle guardie UI delle pagine.
    const guarded: Partial<StoreContextValue> = {
      applyQuotes: asyncNoop,
      toggleCheck: async (id: string) => {
        if (myTxIds.has(id)) await store.toggleCheck(id);
      },
      updateTransaction: async (t: Transaction) => {
        if (myTxIds.has(t.id)) await store.updateTransaction(t);
      },
      deleteTransaction: async (id: string) => {
        if (myTxIds.has(id)) {
          await store.deleteTransaction(id);
          return;
        }
        const row = sharedTxs.find((t) => t.id === id);
        if (row && ctx.editableAccountIds.has(row.accountId)) {
          await ctx.deleteShared(id);
        }
      },
      bulkDeleteTransactions: async (ids: string[]) =>
        store.bulkDeleteTransactions(ids.filter((id) => myTxIds.has(id))),
      bulkUpdateTransactions: async (ids, changes) =>
        store.bulkUpdateTransactions(
          ids.filter((id) => myTxIds.has(id)),
          changes
        ),
      updateInvestmentTransaction: async () => undefined,
      deleteInvestmentTransaction: asyncNoop,
      setManualPrice: asyncNoop,
      updateInvestmentAsset: asyncNoop,
    };

    if (ctx.scope === "all") {
      // ---- Vista "Insieme": i miei + il condiviso ----------------------------
      // Le categorie/fornitori ALTRUI con lo stesso nome (e kind) si fondono
      // nei MIEI rimappando i riferimenti dei movimenti: i grafici aggregano
      // "Spesa mia" + "Spesa sua" in una voce sola. I non corrispondenti
      // restano voci separate.
      // ponytail: match per nome intero case-insensitive (niente gerarchie),
      // spezzalo per-padre se un giorno servirà più precisione.
      const myCatByKey = new Map(
        store.categories.map((c) => [
          `${c.name.trim().toLowerCase()}|${c.kind}`,
          c.id,
        ])
      );
      const catRemap = new Map<string, string>();
      const extraCats: Category[] = [];
      for (const c of shared.categories) {
        const mine = myCatByKey.get(`${c.name.trim().toLowerCase()}|${c.kind}`);
        if (mine) catRemap.set(c.id, mine);
        else extraCats.push(c);
      }
      const myVenByName = new Map(
        store.vendors.map((v) => [v.name.trim().toLowerCase(), v.id])
      );
      const venRemap = new Map<string, string>();
      const extraVens = shared.vendors.filter((v) => {
        const mine = myVenByName.get(v.name.trim().toLowerCase());
        if (mine) {
          venRemap.set(v.id, mine);
          return false;
        }
        return true;
      });
      const remappedTxs = sharedTxs.map((t) => ({
        ...t,
        categoryId: t.categoryId
          ? catRemap.get(t.categoryId) ?? t.categoryId
          : t.categoryId,
        vendorId: t.vendorId ? venRemap.get(t.vendorId) ?? t.vendorId : t.vendorId,
      }));

      return {
        ...base,
        ...guarded,
        accounts: [...store.accounts, ...sharedAccounts],
        transactions: [...store.transactions, ...remappedTxs],
        categories: [...store.categories, ...extraCats],
        vendors: [...store.vendors, ...extraVens],
        budgets: [], // i budget sono personali: fuori dalla vista aggregata
        portfolios: [...store.portfolios, ...sharedPortfolios],
        investmentAssets: [...store.investmentAssets, ...shared.investmentAssets],
        investmentTransactions: [
          ...store.investmentTransactions,
          ...sharedInvTxs,
        ],
        canEditTx,
        isMineTx,
      };
    }

    // ---- Vista singolo co-membro: SOLO il suo condiviso ----------------------
    return {
      ...base,
      ...guarded,
      accounts: sharedAccounts,
      transactions: sharedTxs,
      categories: shared.categories,
      vendors: shared.vendors,
      budgets: [],
      portfolios: sharedPortfolios,
      investmentAssets: shared.investmentAssets,
      investmentTransactions: sharedInvTxs,
      canEditTx: (t) => ctx.editableAccountIds.has(t.accountId),
      isMineTx: () => false,
    };
  }, [store, ctx]);
}
