// =============================================================================
// sync.ts — SyncRepository: local-first + sync per la build NATIVA (Capacitor)
// =============================================================================
// Architettura (v1 — un dispositivo + backup cloud):
//
//   UI/store ──▶ SyncRepository ──▶ LocalRepository (localStorage + mirror file)
//                     │                    ▲
//                     │ coda persistente   │ pull (replace) quando la coda è vuota
//                     ▼                    │
//               SupabaseRepository ────────┘
//
//  - OGNI lettura/mutazione va sul LocalRepository → istantanea e offline.
//  - Ogni mutazione viene anche ACCODATA come {method, args} nella coda
//    persistente (localStorage + mirror durevole su file).
//  - flush(): quando online, riesegue la coda IN ORDINE sui metodi di
//    SupabaseRepository (che replicano server-side le stesse cascate del
//    locale: riassegnazioni su deleteAccount/deleteVendor, ecc.).
//  - load(): idrata i mirror durevoli, poi se online fa flush; se la coda
//    si svuota fa PULL del remoto (source of truth) e REPLACE del locale.
//    Se offline (o flush incompleto) ritorna lo stato locale: mai bloccati.
//
// Politica conflitti v1: push-prima-di-pull. Il multi-dispositivo simultaneo
// offline è fuori scope (documentato); updated_at + trigger sono già in DB
// (supabase_sync.sql) come base per la LWW per-riga futura.
//
// Errori in flush:
//  - errori di RETE (fetch failed / offline): la coda resta intatta, si
//    ritenta con backoff esponenziale; NON incrementano i tentativi.
//  - errori PERMANENTI (violazioni Postgres 22xxx/23xxx, validazioni): l'op
//    viene scartata dopo il primo rifiuto (ritentare non può riuscire) e
//    l'errore è esposto nello stato sync; il pull successivo riconverge.
//  - altri errori: ritentati fino a MAX_ATTEMPTS, poi scartati.
// =============================================================================

import type {
  Account,
  AppState,
  BudgetEntry,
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
} from "../types";
import { App } from "@capacitor/app";
import { isNative } from "@/lib/native";
import { LocalRepository, LOCAL_STATE_KEY } from "./local";
import type { SupabaseRepository } from "./supabase";
import {
  flushDurableMirror,
  hydrateFromDurable,
  mirrorDurable,
  removeDurable,
} from "./driver";
import {
  RECEIPT_MARKER,
  clearReceiptImages,
  hasReceiptImage,
  loadReceiptImage,
  saveReceiptImage,
} from "./receipt-images";

const QUEUE_KEY = "familyvault.syncqueue.v1";

/**
 * SEC (multi-tenant): rimuove TUTTI i dati locali (stato + coda + mirror
 * durevoli). Da chiamare al SIGNOUT nella build nativa: senza questa pulizia
 * un login successivo con un ALTRO utente vedrebbe/reinvierebbe i dati del
 * precedente (la coda verrebbe replayed con la nuova sessione → cross-tenant).
 * Nota: eventuali modifiche offline non ancora sincronizzate vengono perse —
 * è il costo esplicito del signout.
 */
export function purgeLocalData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LOCAL_STATE_KEY);
  window.localStorage.removeItem(QUEUE_KEY);
  removeDurable(LOCAL_STATE_KEY);
  removeDurable(QUEUE_KEY);
  // Le immagini scontrino del vecchio utente non devono restare sul device.
  void clearReceiptImages();
}
const MAX_ATTEMPTS = 8;
const BACKOFF_BASE_MS = 5_000;
const BACKOFF_MAX_MS = 5 * 60_000;
const IDLE_FLUSH_INTERVAL_MS = 30_000;

/** Metodi di mutazione del Repository rieseguibili sul remoto. */
type MutationMethod =
  | "upsertAccount"
  | "deleteAccount"
  | "upsertCategory"
  | "deleteCategory"
  | "bulkInsertCategories"
  | "upsertVendor"
  | "deleteVendor"
  | "bulkInsertVendors"
  | "upsertTransaction"
  | "bulkInsertTransactions"
  | "bulkDeleteTransactions"
  | "bulkUpdateTransactions"
  | "deleteTransaction"
  | "deleteTransactionsByVendor"
  | "upsertBudget"
  | "deleteBudget"
  | "upsertScanMemory"
  | "upsertRecurringRule"
  | "deleteRecurringRule"
  | "upsertPortfolio"
  | "deletePortfolio"
  | "upsertInvestmentAsset"
  | "upsertInvestmentTransaction"
  | "deleteInvestmentTransaction"
  | "clearAll";

interface QueuedOp {
  id: string;
  ts: number;
  method: MutationMethod;
  args: unknown[];
  attempts: number;
}

export interface SyncStatus {
  /** navigator.onLine al momento dell'ultima valutazione. */
  online: boolean;
  /** true mentre un flush/pull è in corso. */
  syncing: boolean;
  /** Numero di operazioni in coda (0 = tutto sincronizzato). */
  pending: number;
  /** ISO dell'ultimo sync completo (flush totale + pull ok). */
  lastSyncAt: string | null;
  /** Ultimo errore PERMANENTE che ha scartato un'operazione (per l'UI). */
  lastError: string | null;
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

/** Errore di rete → ritentabile all'infinito, non consuma tentativi. */
function isNetworkError(err: unknown): boolean {
  const msg = String((err as Error)?.message ?? err).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("load failed") || // WebKit
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("fetcherror") ||
    msg.includes("abort")
  );
}

/** Violazioni Postgres (integrità/dati) → ritentare non può riuscire. */
function isPermanentError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  if (typeof code === "string" && /^(22|23)\d{3}$/.test(code)) return true;
  return false;
}

/** Prima del push al cloud, sostituisce il marker immagine con il dataURL
 *  vero dallo store locale: è ciò che SupabaseRepository.pushReceiptImage
 *  carica sul bucket Storage (in tabella finisce solo il marker). Per gli
 *  EDIT comporta un re-upload (~200 KB) idempotente — accettabile e
 *  self-healing: garantisce che il file esista in cloud. Se l'immagine
 *  locale non c'è più, meglio null di un marker senza file. */
async function materializeReceiptArgs(op: QueuedOp): Promise<unknown[]> {
  const swap = async (t: Transaction): Promise<Transaction> =>
    t.receiptImage === RECEIPT_MARKER
      ? { ...t, receiptImage: await loadReceiptImage(t.id) }
      : t;
  if (op.method === "upsertTransaction") {
    return [await swap(op.args[0] as Transaction)];
  }
  if (op.method === "bulkInsertTransactions") {
    return [await Promise.all((op.args[0] as Transaction[]).map(swap))];
  }
  return op.args;
}

export class SyncRepository implements Repository {
  isRemote = true;

  private local: LocalRepository;
  private remote: SupabaseRepository;
  private queue: QueuedOp[] = [];
  private queueLoaded = false;
  private hydrated = false;
  private flushing: Promise<void> | null = null;
  private backoffUntil = 0;
  private failuresInARow = 0;
  private status: SyncStatus = {
    online: isOnline(),
    syncing: false,
    pending: 0,
    lastSyncAt: null,
    lastError: null,
  };
  private listeners = new Set<(s: SyncStatus) => void>();

  /** Il backend remoto, per le operazioni che non passano dalla coda: sblocco
   *  delle chiavi E2EE e migrazione. Un accessore e non un cast sul campo
   *  privato, cosi' rinominarlo resta un errore di compilazione. */
  get remoteRepository(): SupabaseRepository {
    return this.remote;
  }

  constructor(local: LocalRepository, remote: SupabaseRepository) {
    this.local = local;
    this.remote = remote;

    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.backoffUntil = 0;
        this.failuresInARow = 0;
        this.setStatus({ online: true });
        void this.flush();
      });
      window.addEventListener("offline", () => this.setStatus({ online: false }));
      // Heartbeat: se c'è coda e siamo online, riprova periodicamente (copre
      // i casi in cui l'evento "online" non scatta, es. captive portal).
      window.setInterval(() => {
        if (this.queue.length > 0 && isOnline()) void this.flush();
      }, IDLE_FLUSH_INTERVAL_MS);
    }

    // NATIVO: al passaggio in BACKGROUND flush immediato del mirror durevole
    // (il write-through è debounced a 800ms: senza questo, iOS può sospendere
    // o terminare l'app prima che l'ultima scrittura arrivi su file). Finding
    // Fase 7: flushDurableMirror esisteva ma non era mai cablata.
    if (isNative()) {
      void App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) void flushDurableMirror();
      });
    }
  }

  // ---- Stato sync (per l'UI) -------------------------------------------------

  getStatus(): SyncStatus {
    return this.status;
  }

  subscribe(fn: (s: SyncStatus) => void): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  private setStatus(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch, pending: this.queue.length };
    for (const fn of Array.from(this.listeners)) fn(this.status);
  }

  /** Forza un tentativo di sync (bottone "Sincronizza ora"). */
  async syncNow(): Promise<void> {
    this.backoffUntil = 0;
    await this.flush();
    if (this.queue.length === 0) await this.pullReplace();
  }

  // ---- Coda persistente --------------------------------------------------------

  private loadQueue() {
    if (this.queueLoaded || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(QUEUE_KEY);
      this.queue = raw ? (JSON.parse(raw) as QueuedOp[]) : [];
    } catch {
      this.queue = [];
    }
    this.queueLoaded = true;
    this.setStatus({});
  }

  private saveQueue() {
    if (typeof window === "undefined") return;
    const json = JSON.stringify(this.queue);
    window.localStorage.setItem(QUEUE_KEY, json);
    mirrorDurable(QUEUE_KEY, json);
    this.setStatus({});
  }

  private enqueue(method: MutationMethod, args: unknown[]) {
    this.loadQueue();
    if (method === "clearAll") {
      // Compaction: un reset totale rende irrilevante tutto ciò che precede.
      this.queue = [];
    }
    this.queue.push({ id: uuid(), ts: Date.now(), method, args, attempts: 0 });
    this.saveQueue();
    // Best-effort: prova subito a spingere (no await: la UI non aspetta).
    if (isOnline()) void this.flush();
  }

  // ---- Flush → remoto ----------------------------------------------------------

  private async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    this.flushing = this.doFlush().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async doFlush(): Promise<void> {
    this.loadQueue();
    if (this.queue.length === 0) return;
    if (!isOnline()) {
      this.setStatus({ online: false });
      return;
    }
    if (Date.now() < this.backoffUntil) return;

    this.setStatus({ online: true, syncing: true });
    try {
      while (this.queue.length > 0) {
        const op = this.queue[0];
        try {
          const fn = this.remote[op.method] as (
            ...a: unknown[]
          ) => Promise<unknown>;
          await fn.apply(this.remote, await materializeReceiptArgs(op));
          this.queue.shift();
          this.saveQueue();
          this.failuresInARow = 0;
        } catch (err) {
          if (isNetworkError(err)) {
            // Rete giù: la coda resta intatta, si riproverà (backoff).
            this.failuresInARow++;
            this.scheduleBackoff();
            return;
          }
          if (isPermanentError(err) || op.attempts + 1 >= MAX_ATTEMPTS) {
            // Non può riuscire (o ha esaurito i tentativi): scarta e continua.
            console.warn("[sync] op scartata", {
              method: op.method,
              error: String((err as Error)?.message ?? err),
            });
            this.queue.shift();
            this.saveQueue();
            this.setStatus({
              lastError: `${op.method}: ${String((err as Error)?.message ?? err)}`,
            });
            continue;
          }
          op.attempts++;
          this.saveQueue();
          this.failuresInARow++;
          this.scheduleBackoff();
          return;
        }
      }
    } finally {
      this.setStatus({ syncing: false });
    }
  }

  private scheduleBackoff() {
    const delay = Math.min(
      BACKOFF_BASE_MS * 2 ** Math.max(0, this.failuresInARow - 1),
      BACKOFF_MAX_MS
    );
    this.backoffUntil = Date.now() + delay;
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        if (this.queue.length > 0 && isOnline()) void this.flush();
      }, delay + 50);
    }
  }

  // ---- Pull → replace locale -----------------------------------------------------

  /** Scarica lo stato remoto (source of truth) e SOSTITUISCE il locale.
   *  Da chiamare SOLO a coda vuota, altrimenti si perderebbero le op locali. */
  private async pullReplace(): Promise<boolean> {
    if (this.queue.length > 0) return false;
    try {
      const remoteState = await this.remote.load();
      if (this.queue.length > 0) return false; // mutazioni nel frattempo
      await this.replaceLocal(remoteState);
      this.setStatus({ lastSyncAt: new Date().toISOString(), lastError: null });
      return true;
    } catch (err) {
      if (!isNetworkError(err)) {
        console.warn("[sync] pull fallito", {
          error: String((err as Error)?.message ?? err),
        });
      }
      return false;
    }
  }

  private async replaceLocal(state: AppState) {
    if (typeof window === "undefined") return;
    // Dal cloud ormai arrivano solo MARKER (le immagini vivono su Supabase
    // Storage, non più nella colonna): questo ramo dataURL resta come
    // paracadute per eventuali righe legacy non migrate — le sposta nello
    // store dedicato e lascia il marker nel JSON (quota localStorage).
    const transactions = await Promise.all(
      state.transactions.map(async (t) => {
        if (!t.receiptImage?.startsWith("data:")) return t;
        if (!(await hasReceiptImage(t.id))) {
          await saveReceiptImage(t.id, t.receiptImage);
        }
        return { ...t, receiptImage: RECEIPT_MARKER };
      })
    );
    const json = JSON.stringify({ ...state, transactions });
    window.localStorage.setItem(LOCAL_STATE_KEY, json);
    mirrorDurable(LOCAL_STATE_KEY, json);
  }

  // ---- Repository: load ------------------------------------------------------------

  /** Solo ciò che è già sul dispositivo: nessuna rete, nessuna attesa.
   *
   *  ⚠️ Esiste perché `load()` qui sotto **aspetta il cloud prima di
   *  restituire dati che ha già in mano**, e su un telefono quella era
   *  un'attesa di secondi a schermo vuoto — l'app sembrava rotta. I dati
   *  locali sono la stessa cosa che si vedrà dopo: la sincronizzazione può
   *  arrivare mentre l'utente guarda.
   *
   *  `null` se non c'è ancora niente (primo accesso su questo dispositivo):
   *  dipingere un'app vuota che un secondo dopo si popola è peggio di
   *  un'attesa. */
  async loadFast(): Promise<AppState | null> {
    await this.hydrate();
    const state = await this.local.load();
    return state.accounts.length > 0 ? state : null;
  }

  /** Ri-idrata da file durevole se iOS ha spurgato il localStorage. Una volta
   *  sola per sessione, e attesa da chiunque arrivi per primo. */
  private async hydrate(): Promise<void> {
    if (this.hydrated) return;
    await hydrateFromDurable(LOCAL_STATE_KEY);
    await hydrateFromDurable(QUEUE_KEY);
    this.hydrated = true;
  }

  async load(): Promise<AppState> {
    // 1. Ri-idrata da file durevole se iOS ha spurgato il localStorage.
    await this.hydrate();
    this.loadQueue();

    // 2. Se online: push della coda; se svuotata, pull del remoto.
    if (isOnline()) {
      await this.flush();
      if (this.queue.length === 0) {
        await this.pullReplace();
      }
    }

    // 3. In ogni caso: lo stato locale è ciò che l'utente vede.
    return this.local.load();
  }

  // ---- Repository: mutazioni (locale + coda) ------------------------------------

  async upsertAccount(a: Account) {
    const res = await this.local.upsertAccount(a);
    this.enqueue("upsertAccount", [a]);
    return res;
  }

  async deleteAccount(id: string, moveTo: string | null) {
    await this.local.deleteAccount(id, moveTo);
    this.enqueue("deleteAccount", [id, moveTo]);
  }

  async upsertCategory(c: Category) {
    const res = await this.local.upsertCategory(c);
    this.enqueue("upsertCategory", [c]);
    return res;
  }

  async deleteCategory(id: string) {
    await this.local.deleteCategory(id);
    this.enqueue("deleteCategory", [id]);
  }

  async bulkInsertCategories(items: Category[]) {
    const res = await this.local.bulkInsertCategories(items);
    // Accoda SOLO ciò che il locale ha effettivamente inserito (dedup già fatto).
    if (res.length) this.enqueue("bulkInsertCategories", [res]);
    return res;
  }

  async upsertVendor(v: Vendor) {
    const res = await this.local.upsertVendor(v);
    this.enqueue("upsertVendor", [v]);
    return res;
  }

  async deleteVendor(id: string) {
    await this.local.deleteVendor(id);
    this.enqueue("deleteVendor", [id]);
  }

  async bulkInsertVendors(items: Vendor[]) {
    const res = await this.local.bulkInsertVendors(items);
    if (res.length) this.enqueue("bulkInsertVendors", [res]);
    return res;
  }

  async upsertTransaction(t: Transaction) {
    const res = await this.local.upsertTransaction(t);
    this.enqueue("upsertTransaction", [t]);
    return res;
  }

  async bulkInsertTransactions(items: Transaction[]) {
    const res = await this.local.bulkInsertTransactions(items);
    if (res.length) this.enqueue("bulkInsertTransactions", [res]);
    return res;
  }

  async bulkDeleteTransactions(ids: string[]) {
    const res = await this.local.bulkDeleteTransactions(ids);
    if (ids.length) this.enqueue("bulkDeleteTransactions", [ids]);
    return res;
  }

  async bulkUpdateTransactions(ids: string[], changes: TransactionBulkChanges) {
    const res = await this.local.bulkUpdateTransactions(ids, changes);
    if (ids.length) this.enqueue("bulkUpdateTransactions", [ids, changes]);
    return res;
  }

  async deleteTransaction(id: string) {
    await this.local.deleteTransaction(id);
    this.enqueue("deleteTransaction", [id]);
  }

  async deleteTransactionsByVendor(vendorId: string) {
    const res = await this.local.deleteTransactionsByVendor(vendorId);
    this.enqueue("deleteTransactionsByVendor", [vendorId]);
    return res;
  }

  async upsertBudget(b: BudgetEntry) {
    const res = await this.local.upsertBudget(b);
    this.enqueue("upsertBudget", [b]);
    return res;
  }

  async upsertRecurringRule(r: RecurringRule) {
    const res = await this.local.upsertRecurringRule(r);
    this.enqueue("upsertRecurringRule", [r]);
    return res;
  }

  async deleteRecurringRule(id: string) {
    await this.local.deleteRecurringRule(id);
    this.enqueue("deleteRecurringRule", [id]);
  }

  async upsertScanMemory(m: ScanMemory) {
    const res = await this.local.upsertScanMemory(m);
    this.enqueue("upsertScanMemory", [m]);
    return res;
  }

  async deleteBudget(id: string) {
    await this.local.deleteBudget(id);
    this.enqueue("deleteBudget", [id]);
  }

  async upsertPortfolio(p: Portfolio) {
    const res = await this.local.upsertPortfolio(p);
    this.enqueue("upsertPortfolio", [p]);
    return res;
  }

  async deletePortfolio(id: string) {
    await this.local.deletePortfolio(id);
    this.enqueue("deletePortfolio", [id]);
  }

  async upsertInvestmentAsset(a: InvestmentAsset) {
    const res = await this.local.upsertInvestmentAsset(a);
    // Il locale può aver fatto merge su un asset esistente (match per symbol):
    // accoda la versione risultante, così il remoto riceve lo stesso record.
    this.enqueue("upsertInvestmentAsset", [res]);
    return res;
  }

  async upsertInvestmentTransaction(
    t: InvestmentTransaction,
    cashMovement: Transaction
  ) {
    const res = await this.local.upsertInvestmentTransaction(t, cashMovement);
    // Op unica con entrambe le parti → il replay remoto mantiene il legame.
    this.enqueue("upsertInvestmentTransaction", [t, cashMovement]);
    return res;
  }

  async deleteInvestmentTransaction(id: string) {
    await this.local.deleteInvestmentTransaction(id);
    this.enqueue("deleteInvestmentTransaction", [id]);
  }

  async clearAll() {
    await this.local.clearAll();
    this.enqueue("clearAll", []);
    removeDurable(LOCAL_STATE_KEY);
  }
}
