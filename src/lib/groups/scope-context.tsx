"use client";

import * as React from "react";
import { v4 as uuid } from "uuid";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";
import type { StoreContextValue } from "@/lib/store-types";
import type {
  Category,
  RecurringRule,
  Transaction,
  TransactionBulkChanges,
  TransactionKind,
  Vendor,
} from "@/lib/types";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import { pendingWork, withSkippedDates } from "@/lib/recurring-rules";
import { t } from "@/lib/i18n/dictionaries";
import {
  listMyGroups,
  listMembers,
  type Group,
  type GroupMember,
} from "./client";
import { fetchGroupSharedData, type GroupSharedData } from "./shared-data";
import { readMembershipCache, writeMembershipCache } from "./membership-cache";
import { lastKnownUid } from "@/lib/onboarding/flags";
import { loadGroupProfiles } from "@/lib/profile/store";
import {
  GroupKeyPendingError,
  adoptPendingNames,
  refreshMyGroupLabels,
} from "./group-crypto";
import {
  listEditableAccountIds,
  listAccountPickables,
  addSharedTransaction,
  updateSharedTransaction,
  deleteSharedTransaction,
  createSharedCategory,
  createSharedVendor,
  listSharedRules,
  addSharedRule,
  updateSharedRule,
  deleteSharedRule,
  skipSharedRuleDates,
  sharedTxInputOf,
  type AccountPickables,
  type SharedRuleInput,
  type SharedTxInput,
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
//
// 🔴 **Col permesso di modifica si fa quello che si fa sul proprio**: aggiungere
// con fornitore, verifica, pianificato e ricorrente; modificare; spuntare;
// selezionare ed eliminare o modificare in blocco; creare al volo una categoria
// o un fornitore. Ogni pezzo che mancava era una schermata «uguale ma non
// del tutto», e l'utente se ne accorge al primo tocco.
// =============================================================================

export interface SharedRule {
  rule: RecurringRule;
  ownerUid: string;
}

/** Categoria o fornitore da creare al volo nei dati del proprietario. */
export interface NewSharedCategory {
  name: string;
  kind: TransactionKind;
  color?: string;
  icon?: string | null;
  parentId?: string | null;
}
export interface NewSharedVendor {
  name: string;
  color?: string;
  icon?: string | null;
}

export type SharedScope = "mine" | "all" | string; // string = uid del co-membro

const shortLabel = (email: string) => email.split("@")[0];

export interface SharedScopeValue {
  /** true quando siamo in modalità remota e c'è un gruppo con altri membri. */
  enabled: boolean;
  loadingGroups: boolean;
  /** TUTTI i gruppi di cui sono membro, in ordine di creazione/ingresso.
   *  Prima si prendeva `gs[0]` e si buttava via il resto: chi entrava in due
   *  gruppi non vedeva il secondo, e uscendo dal primo «restava dentro» —
   *  perché al suo posto compariva l'altro. */
  groups: Group[];
  /** Il gruppo ATTIVO: uno alla volta, perché un gruppo è un confine di
   *  riservatezza e sommarli lo affiderebbe a un filtro che si può scordare. */
  group: Group | null;
  /** Cambia gruppo attivo. La scelta si ricorda fra i riavvii; lo scope
   *  persona no — quello torna sempre a «I miei». */
  setActiveGroup: (id: string) => void;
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
  /** Categorie e fornitori del PROPRIETARIO per ogni conto condiviso
   *  modificabile (già senza i nascosti): alimentano il modulo del movimento.
   *  Solo quelli con un nome da mostrare; `unnamed` conta gli altri, che
   *  arrivano quando il proprietario apre l'app. */
  pickablesByEditableAccount: Map<string, AccountPickables>;
  /** I ricorrenti dei conti condivisi, già decifrati. */
  sharedRules: SharedRule[];
  refreshMembership: () => Promise<void>;
  /** `force` salta la finestra di freschezza: si usa dopo una scrittura. */
  refreshShared: (force?: boolean) => Promise<void>;
  /** Aggiunge un movimento su un conto condiviso (RPC) e aggiorna la cache. */
  addShared: (input: SharedTxInput) => Promise<void>;
  /** Riscrive un movimento condiviso. `input` è la riga COMPLETA: la funzione
   *  SQL non conosce i valori vecchi (sono cifrati), quindi non si manda un
   *  pezzo solo. */
  updateShared: (txId: string, input: SharedTxInput) => Promise<void>;
  /** Elimina un movimento condiviso (RPC) e aggiorna la cache. */
  deleteShared: (txId: string) => Promise<void>;
  bulkDeleteShared: (ids: string[]) => Promise<number>;
  bulkUpdateShared: (ids: string[], changes: TransactionBulkChanges) => Promise<number>;
  /** Crea una categoria / un fornitore nei dati del proprietario del conto. */
  createSharedCategory: (accountId: string, input: NewSharedCategory) => Promise<Category>;
  createSharedVendor: (accountId: string, input: NewSharedVendor) => Promise<Vendor>;
  addSharedRule: (input: SharedRuleInput) => Promise<void>;
  updateSharedRule: (rule: RecurringRule) => Promise<void>;
  deleteSharedRule: (ruleId: string) => Promise<void>;
  labelOf: (uid: string) => string;
}

const DISABLED: SharedScopeValue = {
  enabled: false,
  loadingGroups: false,
  groups: [],
  group: null,
  setActiveGroup: () => {},
  members: [],
  others: [],
  myUid: null,
  scope: "mine",
  setScope: () => {},
  shared: null,
  loadingShared: false,
  sharedError: null,
  editableAccountIds: new Set(),
  pickablesByEditableAccount: new Map(),
  sharedRules: [],
  refreshMembership: async () => {},
  refreshShared: async () => {},
  addShared: async () => {},
  updateShared: async () => {},
  deleteShared: async () => {},
  bulkDeleteShared: async () => 0,
  bulkUpdateShared: async () => 0,
  createSharedCategory: async () => {
    throw new Error("no group");
  },
  createSharedVendor: async () => {
    throw new Error("no group");
  },
  addSharedRule: async () => {},
  updateSharedRule: async () => {},
  deleteSharedRule: async () => {},
  labelOf: (uid) => uid,
};

const ScopeContext = React.createContext<SharedScopeValue>(DISABLED);

// -----------------------------------------------------------------------------
// Memoria del gruppo attivo
// -----------------------------------------------------------------------------
// ⚠️ **Non serve legarla all'utente**, e non è una svista: il valore salvato è
// un id di gruppo, e si usa solo se compare nella lista dei gruppi VERI di chi
// ha appena fatto l'accesso. Se sul telefono entra un altro account, i suoi
// gruppi hanno altri id e il ricordo cade da sé sul primo della lista. La
// ricerca è già la guardia — un `uid` in più sarebbe una seconda cosa da tenere
// allineata per niente.
//
// Si ricorda il GRUPPO, mai lo scope persona: quello riparte da «I miei» a ogni
// avvio, perché riaprire l'app dentro i dati di qualcun altro è un'altra cosa
// rispetto al ricordare una preferenza.
const GRUPPO_ATTIVO_KEY = "familyvault.group.active";

/** Per quanto i dati condivisi si considerano ancora buoni.
 *
 *  Due minuti: abbastanza perché passare fra le linguette persona sia
 *  istantaneo (è il gesto che si fa dieci volte di fila), abbastanza poco
 *  perché un movimento aggiunto dall'altro membro compaia da sé senza dover
 *  capire come forzare un aggiornamento. Le proprie scritture non aspettano:
 *  passano da `refreshShared(true)`. */
const SHARED_FRESH_MS = 2 * 60 * 1000;

function readRememberedGroup(): string | null {
  try {
    return localStorage.getItem(GRUPPO_ATTIVO_KEY);
  } catch {
    return null;
  }
}

/** Scrive le occorrenze dei ricorrenti ALTRUI che sono già dovute, sui conti
 *  che posso modificare. Torna quante ne ha create.
 *
 *  🔴 Un abbonamento sul conto di Greco deve comparire anche se Greco non apre
 *  l'app quel giorno: chiunque abbia il permesso di modifica lo genera. Due
 *  telefoni che ci arrivano insieme non fanno doppioni — l'occorrenza
 *  `(series_id, date)` è unica nel database, e la funzione SQL risponde `null`
 *  invece di un errore. Con la sola lettura non si scrive: il movimento arriva
 *  quando apre l'app qualcuno che può. */
async function materializeSharedDue(
  groupId: string,
  rules: SharedRule[],
  editable: ReadonlySet<string>,
  data: GroupSharedData
): Promise<number> {
  const work = pendingWork(
    rules.filter((r) => editable.has(r.rule.accountId)).map((r) => r.rule),
    data.transactions.map((s) => s.tx)
  );
  let created = 0;
  for (const w of work) {
    try {
      const id = await addSharedTransaction(
        groupId,
        {
          accountId: w.accountId,
          kind: w.kind,
          amount: w.amount,
          date: w.date,
          categoryId: w.categoryId,
          vendorId: w.vendorId,
          vendor: w.vendor,
          notes: w.notes,
          seriesId: w.ruleId,
        },
        data.accountKeys.get(w.accountId)
      );
      if (id) created++;
    } catch (e) {
      // Una sola occorrenza non scritta non ferma le altre: al giro dopo si
      // riprova, e siccome il calcolo parte da ciò che esiste, non raddoppia.
      console.warn("[sharing] occorrenza non generata", w.ruleId, w.date, e);
    }
  }
  return created;
}

function rememberGroup(id: string | null) {
  try {
    if (id) localStorage.setItem(GRUPPO_ATTIVO_KEY, id);
    else localStorage.removeItem(GRUPPO_ATTIVO_KEY);
  } catch {
    /* Safari in navigazione privata: si perde solo la preferenza. */
  }
}

export function SharedScopeProvider({ children }: { children: React.ReactNode }) {
  const store = useStore();
  const remote = store.isRemote;
  // Si parte da gruppi e membri dell'ultima apertura (membership-cache.ts):
  // il selettore delle persone c'è dal primo disegno, e si aggiorna da sé.
  const [cached] = React.useState(() => (remote ? readMembershipCache() : null));
  const [myUid, setMyUid] = React.useState<string | null>(cached?.myUid ?? null);
  const [groups, setGroups] = React.useState<Group[]>(cached?.groups ?? []);
  // L'id scelto, non il gruppo: la lista si ricarica (realtime, refresh) e un
  // oggetto tenuto nello stato diventerebbe una copia vecchia di sé stesso.
  const [activeId, setActiveId] = React.useState<string | null>(cached?.activeId ?? null);
  const [members, setMembers] = React.useState<GroupMember[]>(cached?.members ?? []);
  const [loadingGroups, setLoadingGroups] = React.useState(remote && !cached);
  const myUidRef = React.useRef<string | null>(cached?.myUid ?? null);
  // Di quale gruppo sono i membri in mano: cambiare gruppo li ricarica, ma il
  // primo gruppo scelto all'avvio no (li ha appena letti `refreshMembership`).
  const membersOfRef = React.useRef<string | null>(cached?.activeId ?? null);
  const [scope, setScopeRaw] = React.useState<SharedScope>("mine");
  const [shared, setShared] = React.useState<GroupSharedData | null>(null);
  const [loadingShared, setLoadingShared] = React.useState(false);
  const [sharedError, setSharedError] = React.useState<string | null>(null);
  const [editableAccountIds, setEditableAccountIds] = React.useState<Set<string>>(
    new Set()
  );
  const [pickablesByEditableAccount, setPickables] = React.useState<
    SharedScopeValue["pickablesByEditableAccount"]
  >(new Map());
  const [sharedRules, setSharedRules] = React.useState<SharedRule[]>([]);
  // Gli stessi elenchi, leggibili dentro le scritture in blocco.
  const pickablesRef = React.useRef<SharedScopeValue["pickablesByEditableAccount"]>(
    new Map()
  );
  const groupIdRef = React.useRef<string | null>(cached?.activeId ?? null);
  // Lo stesso valore di `activeId`, ma leggibile dentro `refreshMembership`
  // senza metterlo fra le sue dipendenze: entrerebbe in ciclo con il refresh
  // che quel valore lo aggiorna.
  const activeIdRef = React.useRef<string | null>(cached?.activeId ?? null);
  // Le chiavi dei conti condivisi, aperte dall'ultimo `refreshShared`. In un
  // ref e non nello stato: servono dentro un callback al momento della
  // scrittura, non al render, e un render in più per una Map di chiavi
  // crittografiche non serve a nessuno.
  const accountKeysRef = React.useRef<Map<string, CryptoKey>>(new Map());
  // La chiave di gruppo: chiude il nome di una categoria o di un fornitore
  // creati nei dati di un altro membro. Stesso motivo del ref qui sopra.
  const groupKeyRef = React.useRef<CryptoKey | null>(null);
  // Ultima lettura riuscita dei dati condivisi, per gruppo: serve a NON
  // rifarla a ogni tocco. In un ref perché la legge `refreshShared`, che deve
  // restare stabile — metterla nello stato la farebbe ricreare a ogni giro e
  // rimetterebbe in moto tutti gli effetti che dipendono da lei.
  const sharedAtRef = React.useRef<{ gid: string | null; at: number }>({
    gid: null,
    at: 0,
  });
  const sharedRef = React.useRef<GroupSharedData | null>(null);
  // Le regole altrui, leggibili dentro le scritture (vedi `skipSharedOccurrences`).
  const sharedRulesRef = React.useRef<SharedRule[]>([]);
  // Numero dell'ultima lettura partita. Una lettura che finisce DOPO che ne è
  // partita un'altra (una scrittura nel frattempo, o un cambio di gruppo) ha
  // dati più vecchi: si butta, invece di rimettere a schermo ciò che l'ultima
  // spunta aveva appena cambiato.
  const refreshGenRef = React.useRef(0);

  const refreshMembership = React.useCallback(async () => {
    if (!remote) return;
    try {
      const gs = await listMyGroups();
      setGroups(gs);
      // I MIEI nomi di categorie/fornitori/conti, cifrati con la chiave di
      // gruppo, messi a disposizione dei co-membri. Solo il mio dispositivo può
      // farlo (i nomi sono chiusi con la mia chiave personale), e prima l'unico
      // innesco era aprire la vista condivisa: chi non la apriva mai lasciava
      // gli altri davanti a un involucro al posto del nome. In sottofondo e
      // best-effort — non deve rallentare né bloccare niente di ciò che si sta
      // per disegnare.
      // Qualche secondo dopo: all'avvio la rete serve prima a ciò che si vede.
      setTimeout(() => {
        for (const g of gs) {
          void refreshMyGroupLabels(g.id).catch((e) =>
            console.error("[e2ee] pubblicazione etichette fallita", e)
          );
        }
      }, 5000);
      // Quale è l'attivo, in ordine di preferenza: quello scelto in questa
      // sessione → quello ricordato dall'ultima volta → il primo.
      // ⚠️ Sempre riverificato contro la lista VERA: un gruppo da cui si è
      // usciti (o da cui si è stati espulsi) resterebbe altrimenti «attivo» e
      // l'app chiederebbe dati che non può più leggere.
      const scelto =
        gs.find((x) => x.id === activeIdRef.current) ??
        gs.find((x) => x.id === readRememberedGroup()) ??
        gs[0] ??
        null;
      activeIdRef.current = scelto?.id ?? null;
      // Prima di `setActiveId`: l'effetto sul cambio di gruppo non deve
      // partire con un secondo giro identico a questo.
      membersOfRef.current = scelto?.id ?? null;
      setActiveId(scelto?.id ?? null);
      groupIdRef.current = scelto?.id ?? null;
      const g = scelto;
      if (!g) {
        setMembers([]);
        writeMembershipCache({ myUid: myUidRef.current, groups: gs, activeId: null, members: [] });
        return;
      }
      // Nome e foto si uniscono QUI, una volta sola: da questo array passano
      // `labelOf`, lo switcher delle persone, il modulo dei movimenti condivisi
      // e le etichette dei conti altrui. Farlo in ogni punto significherebbe
      // vedere il nome in una schermata e l'email in quella accanto.
      // ⚠️ Best effort: i profili sono un di più, e se la chiamata fallisce si
      // continua a mostrare l'email — che è esattamente com'è oggi.
      // Membri e profili insieme, non uno dopo l'altro: è un giro di rete in meno.
      const [base, profili] = await Promise.all([
        listMembers(g.id),
        loadGroupProfiles(g.id).catch(() => []),
      ]);
      const perUid = new Map(profili.map((p) => [p.userId, p]));
      const uniti = base.map((m) => ({
        ...m,
        username: perUid.get(m.user_id)?.username ?? null,
        photo: perUid.get(m.user_id)?.photo ?? null,
      }));
      // Un cambio di gruppo arrivato nel frattempo: questi membri non sono più
      // quelli da mostrare.
      if (activeIdRef.current !== g.id) return;
      setMembers(uniti);
      writeMembershipCache({ myUid: myUidRef.current, groups: gs, activeId: g.id, members: uniti });
    } catch (e) {
      console.warn("[sharing] membership load failed:", e);
    } finally {
      setLoadingGroups(false);
    }
  }, [remote]);

  /** Ricarica i dati condivisi.
   *
   *  🔴 **Non a ogni tocco.** Prima ogni passaggio su una linguetta persona —
   *  e ogni ritorno dell'app in primo piano — rifaceva TUTTO: catena delle
   *  chiavi di gruppo, dizionario delle etichette, movimenti, conti
   *  modificabili e le categorie di ciascuno. Erano secondi di attesa per
   *  ottenere gli stessi identici dati di due secondi prima, ed è il «ci mette
   *  sempre troppo» segnalato il 14 agosto.
   *
   *  Ora si ricarica solo se i dati mancano o sono vecchi, e quando ci sono già
   *  il giro nuovo parte **senza lo spinner**: si continua a leggere quelli che
   *  si hanno mentre si aggiornano da soli. `force` per dopo una scrittura,
   *  dove rileggere è il punto. */
  const refreshShared = React.useCallback(async (force = false) => {
    const gid = groupIdRef.current;
    if (!remote || !gid) {
      setShared(null);
      setEditableAccountIds(new Set());
      setPickables(new Map());
      pickablesRef.current = new Map();
      setSharedRules([]);
      sharedRulesRef.current = [];
      return;
    }
    const fresco =
      sharedAtRef.current.gid === gid &&
      Date.now() - sharedAtRef.current.at < SHARED_FRESH_MS;
    if (!force && fresco) return;
    const gen = ++refreshGenRef.current;
    // Lo spinner solo quando NON c'è niente da mostrare: con i dati in mano,
    // una rotellina sopra numeri validi li fa sembrare sbagliati.
    if (!sharedRef.current || sharedAtRef.current.gid !== gid) {
      setLoadingShared(true);
    }
    setSharedError(null);
    try {
      let [data, ids] = await Promise.all([
        fetchGroupSharedData(gid),
        listEditableAccountIds(gid),
      ]);
      // I ricorrenti dei conti condivisi, e le loro occorrenze già dovute.
      // ⚠️ Best effort: un problema qui non deve togliere la vista del gruppo.
      let rules: SharedRule[] = [];
      try {
        rules = await listSharedRules(gid, data.accountKeys);
        if (await materializeSharedDue(gid, rules, new Set(ids), data)) {
          data = await fetchGroupSharedData(gid);
        }
      } catch (e) {
        console.warn("[sharing] ricorrenti condivisi non caricati:", e);
      }
      // Categorie e fornitori del proprietario per i conti modificabili (per il
      // modulo). I nomi passano dal dizionario di gruppo: arrivano cifrati con
      // la chiave personale del proprietario, che non abbiamo.
      const picks: SharedScopeValue["pickablesByEditableAccount"] = new Map();
      await Promise.all(
        ids.map(async (accountId) => {
          try {
            picks.set(accountId, await listAccountPickables(gid, accountId, data.labels));
          } catch {
            /* best-effort: il modulo degraderà a elenchi vuoti */
          }
        })
      );
      if (gen !== refreshGenRef.current) return;
      // Le chiavi dei conti servono a SCRIVERE: senza, un movimento aggiunto in
      // un conto condiviso partirebbe in chiaro. Dopo il controllo qui sopra:
      // quelle di una lettura vecchia potrebbero essere di un altro gruppo.
      accountKeysRef.current = data.accountKeys;
      groupKeyRef.current = data.groupKey;
      setShared(data);
      sharedRef.current = data;
      sharedAtRef.current = { gid, at: Date.now() };
      setEditableAccountIds(new Set(ids));
      setPickables(picks);
      pickablesRef.current = picks;
      setSharedRules(rules);
      sharedRulesRef.current = rules;
    } catch (e) {
      if (gen !== refreshGenRef.current) return;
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
      // Chi sono: dal dispositivo, non dalla rete. `getUser()` era un giro al
      // server (e col token scaduto due) prima ancora di chiedere i gruppi.
      try {
        const uid =
          (await lastKnownUid()) ??
          (await createClient().auth.getSession()).data.session?.user.id ??
          null;
        myUidRef.current = uid;
        if (!cancelled) setMyUid(uid);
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
        "group_share_vendor_exclusions",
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

  // 🔴 Adozione: categorie e fornitori che un co-membro ha creato nei MIEI
  // dati. Nascono senza nome — lui non ha la mia chiave — e il nome aspetta nel
  // dizionario di gruppo; qui il mio telefono lo richiude con la mia chiave.
  // Parte appena nello store compare una riga senza nome (all'avvio, o quando
  // il tempo reale la porta mentre l'app è aperta), non a ogni render.
  const hasUnnamed =
    store.categories.some((c) => !c.name) || store.vendors.some((v) => !v.name);
  const refreshStoreRef = React.useRef(store.refresh);
  refreshStoreRef.current = store.refresh;
  React.useEffect(() => {
    if (!remote || !hasUnnamed || groups.length === 0) return;
    let cancelled = false;
    (async () => {
      let adopted = 0;
      for (const g of groups) {
        try {
          adopted += await adoptPendingNames(g.id);
        } catch (e) {
          console.warn("[e2ee] adozione dei nomi fallita", g.id, e);
        }
      }
      if (adopted > 0 && !cancelled) await refreshStoreRef.current();
    })();
    return () => {
      cancelled = true;
    };
  }, [remote, hasUnnamed, groups]);

  const others = React.useMemo(
    () => members.filter((m) => m.user_id !== myUid),
    [members, myUid]
  );

  const group = React.useMemo(
    () => groups.find((g) => g.id === activeId) ?? null,
    [groups, activeId]
  );

  /** Cambia gruppo attivo.
   *
   *  ⚠️ Lo scope persona torna a «I miei»: le persone del gruppo nuovo sono
   *  altre, e restare puntati su un uid che lì non esiste mostrerebbe una
   *  linguetta vuota. Il dataset condiviso si svuota subito invece di essere
   *  lasciato scadere, sennò per un istante si vedrebbero i numeri del gruppo
   *  precedente sotto il nome di quello nuovo. */
  const setActiveGroup = React.useCallback((id: string) => {
    refreshGenRef.current++; // una lettura del gruppo di prima non vale più
    activeIdRef.current = id;
    groupIdRef.current = id;
    setActiveId(id);
    rememberGroup(id);
    setScopeRaw("mine");
    setShared(null);
    setEditableAccountIds(new Set());
    setPickables(new Map());
    pickablesRef.current = new Map();
    setSharedRules([]);
    sharedRulesRef.current = [];
    accountKeysRef.current = new Map();
    groupKeyRef.current = null;
  }, []);

  // I membri del gruppo attivo vanno ricaricati quando l'attivo cambia.
  React.useEffect(() => {
    if (!remote || !activeId || membersOfRef.current === activeId) return;
    void refreshMembership();
    // `refreshMembership` è stabile (dipende dal solo `remote`); qui interessa
    // solo il cambio di `activeId`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, remote]);

  // Se il gruppo sparisce (uscita/rimozione) lo scope torna ai miei dati.
  const enabled = remote && !!group && others.length > 0;
  React.useEffect(() => {
    if (!enabled && scope !== "mine") setScopeRaw("mine");
  }, [enabled, scope]);

  const setScope = React.useCallback(
    (s: SharedScope) => {
      setScopeRaw(s);
      // Cambio scope: si mostrano SUBITO i dati che si hanno, e si aggiornano
      // solo se vecchi. Forzare qui era la ragione per cui ogni passaggio di
      // linguetta costava un caricamento intero.
      if (s !== "mine" && groupIdRef.current) void refreshShared();
    },
    [refreshShared]
  );

  const needGroup = () => {
    const gid = groupIdRef.current;
    if (!gid) throw new Error("no group");
    return gid;
  };
  const keyOf = (accountId: string) => accountKeysRef.current.get(accountId);

  const addShared: SharedScopeValue["addShared"] = React.useCallback(
    async (input) => {
      await addSharedTransaction(needGroup(), input, keyOf(input.accountId));
      // `true`: qui rileggere È il punto, la riga appena scritta deve comparire.
      await refreshShared(true);
    },
    [refreshShared]
  );

  /** Applica subito a schermo una scrittura riuscita, e rilegge in
   *  sottofondo. 🔴 Una spunta sul conto di Greco aspettava la rilettura
   *  intera del gruppo — secondi, per una casella — mentre sui miei è
   *  istantanea. Il server ha già risposto: quello che mostriamo è vero. */
  const patchShared = React.useCallback(
    (fn: (list: GroupSharedData["transactions"]) => GroupSharedData["transactions"]) => {
      const cur = sharedRef.current;
      if (!cur) return;
      const next = { ...cur, transactions: fn(cur.transactions) };
      sharedRef.current = next;
      setShared(next);
      void refreshShared(true);
    },
    [refreshShared]
  );

  /** Come `skipOccurrences` dello store, per i conti altrui: l'occorrenza
   *  eliminata o spostata non deve rinascere dal telefono di nessuno (le
   *  generano il proprietario e chiunque abbia il permesso). Prima della
   *  scrittura, per lo stesso motivo. */
  const skipSharedOccurrences = React.useCallback(async (txs: Transaction[]) => {
    const gid = needGroup();
    for (const { rule } of sharedRulesRef.current) {
      const dates = txs.filter((t) => t.seriesId === rule.id).map((t) => t.date);
      const next = dates.length ? withSkippedDates(rule, dates) : null;
      if (next) await skipSharedRuleDates(gid, next, keyOf(next.accountId));
    }
  }, []);
  const sharedTxById = (id: string) =>
    sharedRef.current?.transactions.find((s) => s.tx.id === id)?.tx;

  const updateShared: SharedScopeValue["updateShared"] = React.useCallback(
    async (txId, input) => {
      const before = sharedTxById(txId);
      if (before?.seriesId && before.date !== input.date) await skipSharedOccurrences([before]);
      // La chiave del conto di DESTINAZIONE: spostata su un altro conto, la
      // riga si apre con quella.
      await updateSharedTransaction(needGroup(), txId, input, keyOf(input.accountId));
      patchShared((list) =>
        list.map((s) =>
          s.tx.id === txId
            ? {
                ...s,
                tx: {
                  ...s.tx,
                  accountId: input.accountId,
                  kind: input.kind,
                  amount: input.amount,
                  date: input.date,
                  categoryId: input.categoryId ?? null,
                  vendorId: input.vendorId ?? null,
                  vendor: input.vendor ?? "",
                  notes: input.notes ?? null,
                  checked: input.checked ?? s.tx.checked,
                  updatedAt: new Date().toISOString(),
                },
              }
            : s
        )
      );
    },
    [patchShared, skipSharedOccurrences]
  );

  const deleteShared: SharedScopeValue["deleteShared"] = React.useCallback(
    async (txId) => {
      const tx = sharedTxById(txId);
      if (tx) await skipSharedOccurrences([tx]);
      await deleteSharedTransaction(needGroup(), txId);
      patchShared((list) => list.filter((s) => s.tx.id !== txId));
    },
    [patchShared, skipSharedOccurrences]
  );

  /** Esegue `op` su ogni riga e rilegge UNA volta alla fine.
   *  ponytail: una chiamata per riga — la funzione SQL controlla il permesso
   *  riga per riga; una versione in blocco se le selezioni diventano grandi.
   *  Se qualcuna fallisce si dice quante, dopo aver applicato le altre. */
  const eachShared = React.useCallback(
    async (ids: string[], op: (gid: string, tx: Transaction) => Promise<void>) => {
      const gid = needGroup();
      const byId = new Map(
        (sharedRef.current?.transactions ?? []).map((s) => [s.tx.id, s.tx])
      );
      let ok = 0;
      let firstError: unknown = null;
      for (const id of ids) {
        const tx = byId.get(id);
        if (!tx) continue;
        try {
          await op(gid, tx);
          ok++;
        } catch (e) {
          firstError ??= e;
        }
      }
      await refreshShared(true);
      if (firstError) {
        const msg = firstError instanceof Error ? firstError.message : String(firstError);
        throw new Error(`${ids.length - ok}/${ids.length}: ${msg}`);
      }
      return ok;
    },
    [refreshShared]
  );

  const bulkDeleteShared: SharedScopeValue["bulkDeleteShared"] = React.useCallback(
    (ids) =>
      eachShared(ids, async (gid, tx) => {
        await skipSharedOccurrences([tx]);
        await deleteSharedTransaction(gid, tx.id);
      }),
    [eachShared, skipSharedOccurrences]
  );

  const bulkUpdateShared: SharedScopeValue["bulkUpdateShared"] = React.useCallback(
    (ids, changes) =>
      eachShared(ids, async (gid, tx) => {
        const accountId = changes.accountId ?? tx.accountId;
        // Il nome denormalizzato del fornitore viene dal SUO elenco: il mio
        // store non conosce i fornitori di un altro.
        const vendor =
          changes.vendorId !== undefined
            ? changes.vendor ??
              pickablesRef.current
                .get(accountId)
                ?.vendors.find((v) => v.id === changes.vendorId)?.name ??
              tx.vendor
            : tx.vendor;
        await updateSharedTransaction(
          gid,
          tx.id,
          {
            ...sharedTxInputOf(tx),
            ...changes,
            accountId,
            vendor,
            categoryId:
              changes.categoryId !== undefined ? changes.categoryId : tx.categoryId,
          },
          keyOf(accountId)
        );
      }),
    [eachShared]
  );

  const createSharedCategoryCb: SharedScopeValue["createSharedCategory"] =
    React.useCallback(
      async (accountId, input) => {
        const groupKey = groupKeyRef.current;
        if (!groupKey) throw new Error(t("sharing.keyPending"));
        const now = new Date().toISOString();
        const created: Category = {
          id: uuid(),
          name: input.name.trim(),
          kind: input.kind,
          parentId: input.parentId ?? null,
          color: input.color ?? null,
          icon: input.icon ?? null,
          createdAt: now,
          updatedAt: now,
        };
        await createSharedCategory(needGroup(), accountId, created, groupKey);
        await refreshShared(true);
        return created;
      },
      [refreshShared]
    );

  const createSharedVendorCb: SharedScopeValue["createSharedVendor"] =
    React.useCallback(
      async (accountId, input) => {
        const groupKey = groupKeyRef.current;
        if (!groupKey) throw new Error(t("sharing.keyPending"));
        const now = new Date().toISOString();
        const created: Vendor = {
          id: uuid(),
          name: input.name.trim(),
          color: input.color ?? null,
          icon: input.icon ?? null,
          isSystem: false,
          createdAt: now,
          updatedAt: now,
        };
        await createSharedVendor(needGroup(), accountId, created, groupKey);
        await refreshShared(true);
        return created;
      },
      [refreshShared]
    );

  const addSharedRuleCb: SharedScopeValue["addSharedRule"] = React.useCallback(
    async (input) => {
      await addSharedRule(needGroup(), uuid(), input, keyOf(input.accountId));
      // Il rilettura genera anche le occorrenze già dovute (una regola che
      // parte oggi ha il suo primo movimento oggi).
      await refreshShared(true);
    },
    [refreshShared]
  );

  const updateSharedRuleCb: SharedScopeValue["updateSharedRule"] = React.useCallback(
    async (rule) => {
      await updateSharedRule(
        needGroup(),
        rule.id,
        {
          accountId: rule.accountId,
          kind: rule.kind,
          amount: rule.amount,
          frequency: rule.frequency,
          startDate: rule.startDate,
          endDate: rule.endDate ?? null,
          categoryId: rule.categoryId,
          vendorId: rule.vendorId,
          vendor: rule.vendor,
          notes: rule.notes,
          active: rule.active,
        },
        keyOf(rule.accountId)
      );
      await refreshShared(true);
    },
    [refreshShared]
  );

  const deleteSharedRuleCb: SharedScopeValue["deleteSharedRule"] = React.useCallback(
    async (ruleId) => {
      await deleteSharedRule(needGroup(), ruleId);
      await refreshShared(true);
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
    groups,
    group,
    setActiveGroup,
    members,
    others,
    myUid,
    scope: enabled ? scope : "mine",
    setScope,
    shared,
    loadingShared,
    sharedError,
    editableAccountIds,
    pickablesByEditableAccount,
    sharedRules,
    refreshMembership,
    refreshShared,
    addShared,
    updateShared,
    deleteShared,
    bulkDeleteShared,
    bulkUpdateShared,
    createSharedCategory: createSharedCategoryCb,
    createSharedVendor: createSharedVendorCb,
    addSharedRule: addSharedRuleCb,
    updateSharedRule: updateSharedRuleCb,
    deleteSharedRule: deleteSharedRuleCb,
    labelOf,
  };

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useSharedScope(): SharedScopeValue {
  return React.useContext(ScopeContext);
}

type NewTransaction = Parameters<StoreContextValue["addTransaction"]>[0];

/** La ricorrenza scelta nel modulo: `null` = un solo movimento pianificato. */
export type NewRecurrence = {
  frequency: RecurrenceFrequency;
  endDate: string | null;
} | null;

/** Tutto ciò che serve a un «Nuovo movimento», uguale in ogni punto che lo
 *  offre (dashboard, Movimenti, Scansiona).
 *
 *  🔴 **Un movimento sul conto di un altro membro non entra nel mio repo.**
 *  Passa dalla RPC di gruppo, che lo scrive sul SUO conto e cifrato con la
 *  chiave di quel conto. `store.addTransaction` lo salvava fra i MIEI dati con
 *  l'id di un conto non mio: il proprietario non l'avrebbe visto mai. Per
 *  questo il salvataggio sta qui, in un punto solo, e non in ogni chiamante.
 *
 *  - `canAdd`: nello scope di una persona il bottone esiste solo se almeno un
 *    suo conto mi è condiviso con permesso di modifica.
 *  - `defaultAccountFor`: il conto scelto in giro per l'app se ci si può
 *    scrivere, altrimenti il primo modificabile della persona guardata, o il
 *    mio conto principale. */
export function useNewTransaction() {
  const store = useStore();
  const { scope, shared, editableAccountIds, addShared, addSharedRule } =
    useSharedScope();
  const person = scope !== "mine" && scope !== "all" ? scope : null;
  const personEditable = React.useMemo(
    () =>
      person
        ? (shared?.accounts ?? [])
            .filter((s) => s.ownerUid === person && editableAccountIds.has(s.account.id))
            .map((s) => s.account.id)
        : [],
    [person, shared, editableAccountIds]
  );

  const add = React.useCallback(
    async (values: NewTransaction): Promise<"mine" | "shared"> => {
      if (values.accountId && editableAccountIds.has(values.accountId)) {
        // Tutto ciò che il modulo ha raccolto, come per un mio conto. La foto
        // dello scontrino no: resta sul telefono di chi l'ha scattata, e sul
        // conto di un altro non la vedrebbe nessuno.
        await addShared({
          accountId: values.accountId,
          kind: values.kind,
          amount: values.amount,
          date: values.date,
          categoryId: values.categoryId,
          vendorId: values.vendorId,
          vendor: values.vendor,
          notes: values.notes?.trim() || null,
          checked: values.checked,
          planned: values.planned,
        });
        return "shared";
      }
      await store.addTransaction(values);
      return "mine";
    },
    [store, editableAccountIds, addShared]
  );

  /** Un pianificato singolo o un RICORRENTE (una regola: i movimenti nascono
   *  a loro tempo), sul mio conto o su quello di un altro. Prima la pagina
   *  Movimenti e la finestra al volo lo facevano ognuna per conto suo, e sul
   *  conto di un altro nessuna delle due sapeva farlo. */
  const addPlanned = React.useCallback(
    async (values: NewTransaction, recurrence: NewRecurrence): Promise<"rule" | "planned"> => {
      if (!recurrence) {
        await add({ ...values, planned: true, seriesId: null });
        return "planned";
      }
      const rule = {
        kind: values.kind,
        accountId: values.accountId ?? store.defaultAccountId(),
        categoryId: values.categoryId,
        vendorId: values.vendorId,
        vendor: values.vendor ?? "",
        amount: values.amount,
        notes: values.notes ?? "",
        frequency: recurrence.frequency,
        startDate: values.date,
        endDate: recurrence.endDate,
      };
      if (editableAccountIds.has(rule.accountId)) await addSharedRule(rule);
      else await store.addRecurringRule(rule);
      return "rule";
    },
    [store, editableAccountIds, add, addSharedRule]
  );

  const defaultAccountFor = (selected: string | null) =>
    selected &&
    (store.accounts.some((a) => a.id === selected) || editableAccountIds.has(selected))
      ? selected
      : personEditable[0] ?? store.defaultAccountId();

  return {
    canAdd: !person || personEditable.length > 0,
    defaultAccountFor,
    /** true se il conto è di un altro membro (e il movimento andrà a lui). */
    isShared: (accountId: string) => editableAccountIds.has(accountId),
    add,
    addPlanned,
  };
}

/** Cosa si può scegliere modificando INSIEME dei movimenti di questi conti.
 *
 *  Tutti miei → i miei elenchi. Tutti di UN solo altro membro, e modificabili
 *  → i suoi conti modificabili, e le sue categorie e i suoi fornitori visibili
 *  su TUTTI quei conti (ogni condivisione può nasconderne di diversi).
 *  Mescolati → nessun elenco, resta la sola spunta: un mio fornitore nei dati
 *  di Greco non esiste, e viceversa. */
export function useBulkEditLists(accountIds: readonly string[]) {
  const store = useStore();
  const { shared, editableAccountIds, pickablesByEditableAccount } = useSharedScope();
  const key = [...new Set(accountIds)].sort().join(",");
  return React.useMemo(() => {
    const ids = key ? key.split(",") : [];
    const mine = new Set(store.accounts.map((a) => a.id));
    if (ids.every((id) => mine.has(id))) {
      return {
        accounts: store.accounts,
        categories: store.categories,
        vendors: store.vendors,
      };
    }
    const rows = (shared?.accounts ?? []).filter((s) =>
      editableAccountIds.has(s.account.id)
    );
    const owners = new Set(
      ids.map((id) => rows.find((s) => s.account.id === id)?.ownerUid ?? "")
    );
    const owner = owners.size === 1 ? [...owners][0] : "";
    if (!owner) return { accounts: [], categories: [], vendors: [] };
    const lists = ids.map((id) => pickablesByEditableAccount.get(id));
    function inAll<T extends { id: string }>(pick: (p: AccountPickables) => T[]): T[] {
      const [first, ...rest] = lists;
      if (!first) return [];
      return pick(first).filter((x) =>
        rest.every((p) => !!p && pick(p).some((y) => y.id === x.id))
      );
    }
    return {
      accounts: rows.filter((s) => s.ownerUid === owner).map((s) => s.account),
      categories: inAll((p) => p.categories),
      vendors: inAll((p) => p.vendors),
    };
  }, [key, store.accounts, store.categories, store.vendors, shared, editableAccountIds, pickablesByEditableAccount]);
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
        recurringRules: [],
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
    // I ricorrenti seguono la persona come tutto il resto: il «previsto» del
    // mese di Greco sommava i MIEI abbonamenti.
    const sharedRules = ctx.sharedRules
      .filter((r) => !memberScope || r.ownerUid === memberScope)
      .map((r) => r.rule);

    const myTxIds = new Set(store.transactions.map((t) => t.id));
    const isMineTx = (t: Transaction) =>
      ctx.scope === "all" && myTxIds.has(t.id);
    const canEditTx = (t: Transaction) =>
      isMineTx(t) || ctx.editableAccountIds.has(t.accountId);

    // La riga ALTRUI così come l'ha scritta il proprietario, se posso
    // modificarla. ⚠️ Quella ORIGINALE, non quella della vista Insieme: lì
    // categorie e fornitori sono rimappati sui MIEI per i grafici, e riscritti
    // così finirebbero sul suo conto con id che nei suoi dati non esistono.
    const sharedById = new Map(sharedTxs.map((t) => [t.id, t]));
    const editableShared = (id: string) => {
      const row = sharedById.get(id);
      return row && ctx.editableAccountIds.has(row.accountId) ? row : undefined;
    };
    const split = (ids: string[]) => ({
      mine: ids.filter((id) => myTxIds.has(id)),
      theirs: ids.filter((id) => !myTxIds.has(id) && editableShared(id)),
    });

    // Mutazioni: negli scope condivisi solo ciò che è consentito. Le righe MIE
    // (vista Insieme) usano il repo normale; quelle altrui su conti 'edit'
    // passano dalle RPC, le altre diventano no-op — cintura di sicurezza oltre
    // alle guardie UI delle pagine.
    const guarded: Partial<StoreContextValue> = {
      applyQuotes: asyncNoop,
      toggleCheck: async (id: string) => {
        if (myTxIds.has(id)) return store.toggleCheck(id);
        const row = editableShared(id);
        if (row) await ctx.updateShared(id, { ...sharedTxInputOf(row), checked: !row.checked });
      },
      updateTransaction: async (t: Transaction) => {
        if (myTxIds.has(t.id)) return store.updateTransaction(t);
        if (editableShared(t.id)) await ctx.updateShared(t.id, sharedTxInputOf(t));
      },
      deleteTransaction: async (id: string) => {
        if (myTxIds.has(id)) return store.deleteTransaction(id);
        if (editableShared(id)) await ctx.deleteShared(id);
      },
      bulkDeleteTransactions: async (ids: string[]) => {
        const { mine, theirs } = split(ids);
        let n = mine.length ? await store.bulkDeleteTransactions(mine) : 0;
        if (theirs.length) n += await ctx.bulkDeleteShared(theirs);
        return n;
      },
      bulkUpdateTransactions: async (ids, changes) => {
        const { mine, theirs } = split(ids);
        let n = mine.length ? await store.bulkUpdateTransactions(mine, changes) : 0;
        if (theirs.length) n += await ctx.bulkUpdateShared(theirs, changes);
        return n;
      },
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
        recurringRules: [...store.recurringRules, ...sharedRules],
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
      recurringRules: sharedRules,
      portfolios: sharedPortfolios,
      investmentAssets: shared.investmentAssets,
      investmentTransactions: sharedInvTxs,
      canEditTx: (t) => ctx.editableAccountIds.has(t.accountId),
      isMineTx: () => false,
    };
  }, [store, ctx]);
}
