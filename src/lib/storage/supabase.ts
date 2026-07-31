import type { SupabaseClient } from "@supabase/supabase-js";
import { v4 as uuid } from "uuid";
import { createClient as createBrowserSupabaseClient } from "../supabase/client";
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
import {
  UNKNOWN_VENDOR_NAME,
  SEED_CATEGORIES,
} from "../seed";
import {
  fromAccountRow,
  toAccountRow,
  fromCategoryRow,
  toCategoryRow,
  fromVendorRow,
  toVendorRow,
  fromTxRow,
  toTxRow,
  fromBudgetRow,
  toBudgetRow,
  fromPortfolioRow,
  toPortfolioRow,
  fromAssetRow,
  toAssetRow,
  fromInvestmentTxRow,
  toInvestmentTxRow,
  fromScanMemoryRow,
  toScanMemoryRow,
  fromRecurringRuleRow,
  toRecurringRuleRow,
  type TxRow,
} from "./supabase-mappers";

/**
 * Schema atteso v3 (vedi supabase_schema_v2.sql per lo script completo):
 *  - accounts(id uuid pk, name text, color text, initial_balance numeric, created_at timestamptz)
 *  - categories(id uuid pk, name text, kind text, parent_id uuid, color text, icon text, created_at timestamptz)
 *  - vendors(id uuid pk, name text, color text, notes text, is_system bool, created_at timestamptz)
 *  - transactions(id uuid pk, date date, kind text, account_id uuid, category_id uuid, vendor_id uuid,
 *                 vendor text, amount numeric, notes text, checked bool, receipt_image text,
 *                 created_at timestamptz, updated_at timestamptz)
 *  - budgets(id uuid pk, month_key text, period text, account_id uuid NULLABLE, category_id uuid, amount numeric)
 */

function isConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

let client: SupabaseClient | null = null;

function sb() {
  if (!client) {
    client = createBrowserSupabaseClient() as unknown as SupabaseClient;
  }
  return client;
}

// -----------------------------------------------------------------------------
// Immagini scontrino → Supabase STORAGE (bucket privato "receipts").
// -----------------------------------------------------------------------------
// La colonna transactions.receipt_image contiene solo il marker "@receipt":
// il binario vive nel bucket al path <uid>/<txId> (RLS per-utente, vedi
// supabase_receipts_storage.sql). Vantaggi: il load() non trasferisce più i
// base64 di TUTTI gli scontrini a ogni avvio, e il Postgres (500 MB free)
// non si riempie di immagini (lo Storage ha 1 GB dedicato).
const RECEIPTS_BUCKET = "receipts";

/** Decodifica un dataURL in Blob SENZA fetch() (la CSP non consente data:). */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  const head = dataUrl.slice(0, comma);
  const mime = /data:([^;,]+)/.exec(head)?.[1] ?? "image/jpeg";
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export class SupabaseRepository implements Repository {
  isRemote = true;
  private userIdPromise: Promise<string> | null = null;
  private authSubscription: { unsubscribe: () => void } | null = null;
  /** load() in corso. Due chiamate sovrapposte (mount + refresh-on-focus, o il
   *  doppio effetto di StrictMode) leggevano entrambe "zero conti" e
   *  chiamavano entrambe bootstrapNewUser: l'utente appena registrato si
   *  ritrovava DUE conti "Principale" (riprodotto: creati a 36 ms di
   *  distanza). Condividendo la promise in volo il bootstrap resta uno solo,
   *  e la seconda chiamata riceve lo stesso stato invece di rifare il giro. */
  private loadPromise: Promise<AppState> | null = null;

  constructor() {
    // SEC: invalida il cache userId quando cambia la sessione (sign-out,
    // sign-in con altra mail, token refresh con nuovo user). Senza questo,
    // il cache userIdPromise sopravvivrebbe a un cambio di utente nella stessa
    // tab e tutte le mutation successive scriverebbero con `user_id` =
    // utente PRECEDENTE → cross-tenant write. Vedi SEC-007 audit.
    if (typeof window !== "undefined") {
      try {
        const { data } = sb().auth.onAuthStateChange((event) => {
          if (
            event === "SIGNED_OUT" ||
            event === "SIGNED_IN" ||
            event === "TOKEN_REFRESHED" ||
            event === "USER_UPDATED"
          ) {
            this.userIdPromise = null;
          }
        });
        this.authSubscription = data.subscription;
      } catch {
        // sb() può fallire se env non configurate — in quel caso non saremmo
        // mai arrivati qui, ma defensive try/catch per non rompere il bundle.
      }
    }
  }

  static available() {
    return isConfigured();
  }

  /** Ritorna l'uuid dell'utente loggato. È cached per non chiamare getUser()
   *  ad ogni mutation. Il cache viene invalidato automaticamente al cambio
   *  di sessione (vedi onAuthStateChange nel constructor) per prevenire
   *  cross-tenant write su logout/login senza reload della pagina. */
  private async userId(): Promise<string> {
    if (!this.userIdPromise) {
      this.userIdPromise = (async () => {
        const { data, error } = await sb().auth.getUser();
        if (error || !data.user) {
          throw new Error(
            "Nessun utente loggato — impossibile leggere/scrivere dati protetti da RLS."
          );
        }
        return data.user.id;
      })();
    }
    return this.userIdPromise;
  }

  /** Bootstrap per nuovo utente: se al primo load non ha conti, gli creiamo
   *  un account "Principale" e (se mancano) il vendor "Sconosciuto" + le
   *  categorie seed. Tutto con uuid FRESCHI (non quelli legacy globali del
   *  primo utente), così non collidiamo con la PRIMARY KEY in DB.
   *
   *  Le opzioni `skipVendor`/`skipCategories` servono per il caso "utente
   *  parzialmente seedato" (es. self-heal precedente che ha creato solo
   *  il vendor di sistema): non ri-creiamo le entità che esistono già. */
  private async bootstrapNewUser(
    uid: string,
    options: { skipVendor?: boolean; skipCategories?: boolean } = {}
  ): Promise<{
    account: Account;
    vendor: Vendor | null;
    categories: Category[];
  }> {
    const now = new Date().toISOString();
    const account: Account = {
      id: uuid(),
      name: "Principale",
      color: "#3b82f6",
      initialBalance: 0,
      createdAt: now,
      updatedAt: now,
    };
    const c = sb();
    const { error: e1 } = await c
      .from("accounts")
      .insert({ ...toAccountRow(account), user_id: uid });
    if (e1) throw enrichSupabaseError(e1, "accounts");

    let vendor: Vendor | null = null;
    if (!options.skipVendor) {
      vendor = {
        id: uuid(),
        name: UNKNOWN_VENDOR_NAME,
        color: "#94a3b8",
        notes:
          "Fornitore di sistema per i movimenti senza fornitore esplicito.",
        isSystem: true,
        createdAt: now,
        updatedAt: now,
      };
      const { error: e2 } = await c
        .from("vendors")
        .insert({ ...toVendorRow(vendor), user_id: uid });
      if (e2) throw enrichSupabaseError(e2, "vendors");
    }

    let categories: Category[] = [];
    if (!options.skipCategories) {
      // Categorie seed: rigenero gli id (i seed-id sono globali, non possono
      // coesistere su due utenti diversi).
      categories = SEED_CATEGORIES.map((cat) => ({
        ...cat,
        id: uuid(),
        createdAt: now,
        updatedAt: now,
      }));
      const { error: e3 } = await c
        .from("categories")
        .insert(
          categories.map((cat) => ({ ...toCategoryRow(cat), user_id: uid }))
        );
      if (e3) throw enrichSupabaseError(e3, "categories");
    }

    return { account, vendor, categories };
  }

  async load(): Promise<AppState> {
    // Serializza le chiamate sovrapposte (vedi loadPromise).
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this.loadInner().finally(() => {
      this.loadPromise = null;
    });
    return this.loadPromise;
  }

  private async loadInner(): Promise<AppState> {
    const c = sb();
    // Le RLS filtrano già per user_id = auth.uid(), quindi le SELECT non
    // hanno bisogno di un .eq("user_id", ...) esplicito. Il join client
    // userebbe il token JWT della sessione corrente.
    //
    // NOTA cap movimenti: PostgREST (Supabase) ha un default `db-max-rows`
    // di 1000 righe per SELECT. Senza pagination esplicita, la query
    // .from("transactions").select("*") restituiva al massimo 1000 righe
    // (le più recenti per date desc), facendo "sparire" agli occhi
    // dell'utente i movimenti più vecchi anche se in DB c'erano. I dati
    // non venivano cancellati: semplicemente non venivano caricati.
    // loadAllTransactionsPaginated() risolve facendo round-trip multipli
    // di 1000 righe ciascuno, fino a un cap di MAX_TRANSACTIONS_LOAD = 10000.
    const [accs, cats, vens, txs, bds, pfs, ias, itx, smem, rrl] = await Promise.all([
      c.from("accounts").select("*").order("created_at"),
      c.from("categories").select("*").order("name"),
      c.from("vendors").select("*").order("name"),
      this.loadAllTransactionsPaginated(),
      c.from("budgets").select("*"),
      c.from("investment_portfolios").select("*").order("created_at"),
      c.from("investment_assets").select("*").order("name"),
      c.from("investment_transactions").select("*").order("date", { ascending: false }),
      c.from("scan_memory").select("*"),
      c.from("recurring_rules").select("*").order("created_at"),
    ]);
    if (accs.error) throw accs.error;
    if (cats.error) throw cats.error;
    // Per vendors, se la tabella non esiste ancora (utente non ha rieseguito
    // lo schema), restituiamo un array vuoto e lasciamo che la UI proponga il
    // fix one-click. Non blocchiamo il load delle altre entità.
    const vendors: Vendor[] = vens.error
      ? []
      : (vens.data ?? []).map(fromVendorRow);
    if (txs.error) throw txs.error;
    if (bds.error) throw bds.error;
    // Le tabelle investimenti potrebbero non esistere se la migrazione non è
    // ancora stata applicata (stessa guardia usata per vendors).
    const portfolios: Portfolio[] = pfs.error ? [] : (pfs.data ?? []).map(fromPortfolioRow);
    const investmentAssets: InvestmentAsset[] = ias.error ? [] : (ias.data ?? []).map(fromAssetRow);
    const investmentTransactions: InvestmentTransaction[] = itx.error ? [] : (itx.data ?? []).map(fromInvestmentTxRow);
    // scan_memory può non esistere se la migrazione v9 non è stata applicata.
    const scanMemory: ScanMemory[] = smem.error ? [] : (smem.data ?? []).map(fromScanMemoryRow);
    // recurring_rules può non esistere se la migrazione v12 non è stata applicata.
    const recurringRules: RecurringRule[] = rrl.error ? [] : (rrl.data ?? []).map(fromRecurringRuleRow);

    const accounts = (accs.data ?? []).map(fromAccountRow);
    const categories = (cats.data ?? []).map(fromCategoryRow);

    // BOOTSTRAP NUOVO UTENTE: il segnale critico è "non ha accounts".
    // Senza account l'utente non può creare nessun movimento (FK violation),
    // quindi se accounts è vuoto facciamo bootstrap COMPLETO (account +
    // vendor di sistema + 12 categorie seed) — anche se per qualche ragione
    // ha già qualche vendor o categoria isolati (es. self-heal precedente
    // o cancellazione parziale dell'utente).
    //
    // Importante: NON ri-creiamo le entità che esistono già. Mergiamo.
    if (accounts.length === 0) {
      const uid = await this.userId();
      const seeded = await this.bootstrapNewUser(uid, {
        skipVendor: vendors.some((v) => v.isSystem),
        skipCategories: categories.length > 0,
      });
      return {
        accounts: [seeded.account],
        categories: seeded.categories.length > 0 ? seeded.categories : categories,
        vendors:
          seeded.vendor != null
            ? [seeded.vendor, ...vendors.filter((v) => !v.isSystem)]
            : vendors,
        transactions: [],
        budgets: [],
        portfolios: [],
        investmentAssets: [],
        investmentTransactions: [],
        scanMemory: [],
        recurringRules: [],
      };
    }

    // SELF-HEAL: utente con conti/categorie ma senza vendor di sistema.
    // Creiamo SOLO il sistema-vendor così tutto il flusso "Sconosciuto"
    // continua a funzionare (delete vendor → riassegna a Sconosciuto).
    const hasSystemVendor = vendors.some((v) => v.isSystem);
    if (!hasSystemVendor) {
      try {
        const uid = await this.userId();
        const sysVendor = await this.createSystemVendor(uid);
        vendors.push(sysVendor);
      } catch (err) {
        console.warn("[supabase] creazione vendor di sistema fallita:", err);
      }
    }

    return {
      accounts,
      categories,
      vendors,
      transactions: (txs.data ?? []).map(fromTxRow),
      budgets: (bds.data ?? []).map(fromBudgetRow),
      portfolios,
      investmentAssets,
      investmentTransactions,
      scanMemory,
      recurringRules,
    };
  }

  /** Carica TUTTE le transactions usando pagination .range() per superare
   *  il default `db-max-rows = 1000` del PostgREST di Supabase. Senza questo
   *  loop la singola .select() ne restituiva al massimo 1000 (le più recenti
   *  per date desc), creando l'illusione che i movimenti più vecchi fossero
   *  stati eliminati.
   *
   *  Cap massimo MAX_TRANSACTIONS_LOAD = 10000 per proteggere il client da
   *  DB enormi (oltre 10k movimenti la pagina lista lavora comunque in lazy
   *  render — vedi `transactions/page.tsx`). Il cap è side-client only:
   *  in DB possono coesistere più movimenti, ma non saranno renderizzati
   *  finché non si alza il cap.
   *
   *  Pagination stabile: ordinamento principale per date desc, tie-breaker
   *  su created_at desc, secondo tie-breaker su id asc. Senza tie-breaker
   *  due righe equi-data potrebbero finire spalmate su due pagine diverse
   *  (duplicati) o saltarne una (perdita).
   *
   *  Restituisce la stessa shape `{ data, error }` di una query Supabase
   *  così il chiamante può usare lo stesso pattern del Promise.all. */
  private async loadAllTransactionsPaginated(): Promise<{
    data: TxRow[] | null;
    error: { message?: string; code?: string } | null;
  }> {
    const PAGE_SIZE = 1000;
    const MAX_TRANSACTIONS_LOAD = 10000;
    const c = sb();
    const all: TxRow[] = [];
    for (let from = 0; from < MAX_TRANSACTIONS_LOAD; from += PAGE_SIZE) {
      const to = Math.min(from + PAGE_SIZE - 1, MAX_TRANSACTIONS_LOAD - 1);
      const { data, error } = await c
        .from("transactions")
        .select("*")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to);
      if (error) return { data: null, error };
      if (!data || data.length === 0) break;
      all.push(...data);
      // Se la pagina è "corta" (meno di PAGE_SIZE righe ricevute), abbiamo
      // raggiunto la fine del dataset: usciamo subito senza un'ultima
      // round-trip vuota.
      if (data.length < to - from + 1) break;
    }
    return { data: all, error: null };
  }

  /** Crea SOLO il vendor di sistema "Sconosciuto" per l'utente corrente.
   *  Usato dal self-heal di load() per utenti legacy. */
  private async createSystemVendor(uid: string): Promise<Vendor> {
    const nowIso = new Date().toISOString();
    const v: Vendor = {
      id: uuid(),
      name: UNKNOWN_VENDOR_NAME,
      color: "#94a3b8",
      notes: "Fornitore di sistema per i movimenti senza fornitore esplicito.",
      isSystem: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const { error } = await sb()
      .from("vendors")
      .insert({ ...toVendorRow(v), user_id: uid });
    if (error) throw enrichSupabaseError(error, "vendors");
    return v;
  }

  async upsertAccount(a: Account) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("accounts")
      .upsert({ ...toAccountRow(a), user_id: uid }, { onConflict: "id" });
    if (error) {
      // SEC: niente payload nei log — contiene PII (nome conto, saldo).
      // Error code + table sono sufficienti per debug.
      console.error("[supabase] upsertAccount failed", { error });
      throw enrichSupabaseError(error, "accounts");
    }
    return a;
  }

  async deleteAccount(id: string) {
    const c = sb();
    const { data: others, error: e1 } = await c
      .from("accounts")
      .select("id")
      .neq("id", id)
      .order("created_at")
      .limit(1);
    if (e1) throw e1;
    if (!others || others.length === 0) {
      throw new Error("Devi avere almeno un conto.");
    }
    const fallbackId = others[0].id;
    const { error: e2 } = await c
      .from("transactions")
      .update({ account_id: fallbackId })
      .eq("account_id", id);
    if (e2) throw e2;
    const { error: e3 } = await c
      .from("budgets")
      .update({ account_id: fallbackId })
      .eq("account_id", id);
    if (e3) throw e3;
    const { error: e4 } = await c.from("accounts").delete().eq("id", id);
    if (e4) throw e4;
  }

  async upsertCategory(c: Category) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("categories")
      .upsert({ ...toCategoryRow(c), user_id: uid }, { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertCategory failed", { error });
      throw enrichSupabaseError(error, "categories");
    }
    return c;
  }

  async deleteCategory(id: string) {
    const { error } = await sb().from("categories").delete().eq("id", id);
    if (error) throw error;
  }

  async bulkInsertCategories(items: Category[]) {
    if (!items.length) return [];
    const uid = await this.userId();
    const { error } = await sb()
      .from("categories")
      .upsert(
        items.map((c) => ({ ...toCategoryRow(c), user_id: uid })),
        { onConflict: "id" }
      );
    if (error) throw error;
    return items;
  }

  async upsertVendor(v: Vendor) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("vendors")
      .upsert({ ...toVendorRow(v), user_id: uid }, { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertVendor failed", { error });
      throw enrichSupabaseError(error, "vendors");
    }
    return v;
  }

  async bulkInsertVendors(items: Vendor[]) {
    if (!items.length) return [];
    const uid = await this.userId();
    // L'indice `vendors_name_unique_per_user` su Supabase rifiuterebbe i
    // duplicati per-utente; preempt-check lato client + ON CONFLICT DO NOTHING
    // via upsert su id (l'unique sul nome non è gestita da PostgREST).
    const { data, error } = await sb()
      .from("vendors")
      .upsert(
        items.map((v) => ({ ...toVendorRow(v), user_id: uid })),
        { onConflict: "id" }
      )
      .select("*");
    if (error) {
      console.error("[supabase] bulkInsertVendors failed", { error });
      throw enrichSupabaseError(error, "vendors");
    }
    return (data ?? []).map(fromVendorRow);
  }

  async deleteVendor(id: string) {
    const c = sb();
    // Trova il system-vendor dell'utente (è quello con is_system=true) per
    // riassegnare i movimenti orfani. NON usiamo l'UUID legacy fisso perché
    // ogni utente ha il suo system-vendor con uuid diverso.
    const uid = await this.userId();
    const { data: sysData, error: eSys } = await c
      .from("vendors")
      .select("id, name")
      .eq("is_system", true)
      .eq("user_id", uid)
      .limit(1);
    if (eSys) throw enrichSupabaseError(eSys, "vendors");
    const systemVendor = sysData?.[0];
    if (!systemVendor) {
      throw new Error(
        "Vendor di sistema non trovato per l'utente corrente. Controlla che esista un vendor con is_system=true."
      );
    }
    if (id === systemVendor.id) {
      throw new Error('Non puoi eliminare il fornitore di sistema "Sconosciuto".');
    }
    // Sposta tutti i movimenti collegati al system-vendor prima di eliminare.
    const { error: e1 } = await c
      .from("transactions")
      .update({ vendor_id: systemVendor.id, vendor: systemVendor.name })
      .eq("vendor_id", id);
    if (e1) throw e1;
    const { error: e2 } = await c.from("vendors").delete().eq("id", id);
    if (e2) throw e2;
  }

  /** Carica il dataURL dell'immagine scontrino sul bucket (upsert). Va fatto
   *  PRIMA della scrittura riga: mai un marker in tabella senza file. Un
   *  errore qui fa fallire l'intera op → la coda di sync la ritenta. */
  private async pushReceiptImage(uid: string, t: Transaction): Promise<void> {
    if (!t.receiptImage?.startsWith("data:")) return; // marker/null: file già su
    const blob = dataUrlToBlob(t.receiptImage);
    const { error } = await sb()
      .storage.from(RECEIPTS_BUCKET)
      .upload(`${uid}/${t.id}`, blob, {
        upsert: true,
        contentType: blob.type,
      });
    if (error) {
      console.error("[supabase] upload scontrino fallito", { error });
      throw new Error(`Upload immagine scontrino: ${error.message}`);
    }
  }

  /** Rimuove i file scontrino dei movimenti eliminati. BEST-EFFORT: un file
   *  orfano nel bucket è innocuo, un delete di movimenti fallito no. */
  private async removeReceiptImages(ids: string[]): Promise<void> {
    if (!ids.length) return;
    try {
      const uid = await this.userId();
      const c = sb();
      const CHUNK = 100;
      for (let i = 0; i < ids.length; i += CHUNK) {
        await c.storage
          .from(RECEIPTS_BUCKET)
          .remove(ids.slice(i, i + CHUNK).map((id) => `${uid}/${id}`));
      }
    } catch {
      /* best-effort */
    }
  }

  async upsertTransaction(t: Transaction) {
    const uid = await this.userId();
    await this.pushReceiptImage(uid, t);
    const { error } = await sb()
      .from("transactions")
      .upsert({ ...toTxRow(t), user_id: uid }, { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertTransaction failed", { error });
      throw enrichSupabaseError(error, "transactions");
    }
    return t;
  }

  async bulkInsertTransactions(items: Transaction[]) {
    if (!items.length) return [];
    const uid = await this.userId();
    const c = sb();
    // Le immagini prima delle righe (stessa regola di upsertTransaction).
    // Nella pratica sono rare qui: lo scan inserisce singolo, l'import Excel
    // non porta immagini.
    for (const t of items) await this.pushReceiptImage(uid, t);
    const CHUNK = 200;
    const inserted: Transaction[] = [];
    for (let i = 0; i < items.length; i += CHUNK) {
      const slice = items.slice(i, i + CHUNK);
      const { data, error } = await c
        .from("transactions")
        .upsert(
          slice.map((t) => ({ ...toTxRow(t), user_id: uid })),
          { onConflict: "id" }
        )
        .select("*");
      if (error) {
        console.error("[supabase] bulkInsertTransactions failed", {
          error,
          chunkStart: i,
          chunkSize: slice.length,
        });
        throw enrichSupabaseError(error, "transactions");
      }
      for (const row of data ?? []) inserted.push(fromTxRow(row));
    }
    return inserted;
  }

  async deleteTransaction(id: string) {
    const { error } = await sb().from("transactions").delete().eq("id", id);
    if (error) throw error;
    await this.removeReceiptImages([id]);
  }

  async bulkDeleteTransactions(ids: string[]) {
    if (!ids.length) return 0;
    const c = sb();
    // Chunk a 500: DELETE WHERE id IN (...) sopra ~1000 elementi può
    // saturare il payload PostgREST o il URL-length se finisce in querystring.
    // 500 è un compromesso safe (postgres tollera molto di più, è il transport
    // HTTP che si lamenta per primo).
    const CHUNK = 500;
    let total = 0;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const slice = ids.slice(i, i + CHUNK);
      const { error, count } = await c
        .from("transactions")
        .delete({ count: "exact" })
        .in("id", slice);
      if (error) {
        console.error("[supabase] bulkDeleteTransactions failed", {
          error,
          chunkStart: i,
          chunkSize: slice.length,
        });
        throw enrichSupabaseError(error, "transactions");
      }
      total += count ?? 0;
    }
    await this.removeReceiptImages(ids);
    return total;
  }

  async bulkUpdateTransactions(ids: string[], changes: TransactionBulkChanges) {
    if (!ids.length) return 0;
    const c = sb();
    // Costruisco il payload UPDATE solo coi campi effettivamente specificati.
    // Snake-case per le colonne DB. updated_at viene aggiornato sempre.
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (changes.categoryId !== undefined) payload.category_id = changes.categoryId;
    if (changes.vendorId !== undefined) payload.vendor_id = changes.vendorId;
    if (changes.vendor !== undefined) payload.vendor = changes.vendor;
    if (changes.accountId !== undefined) payload.account_id = changes.accountId;
    if (changes.checked !== undefined) payload.checked = changes.checked;
    if (changes.amount !== undefined) payload.amount = changes.amount;
    if (changes.notes !== undefined) payload.notes = changes.notes;
    if (Object.keys(payload).length === 1) return 0; // solo updated_at = no-op

    const CHUNK = 500;
    let total = 0;
    for (let i = 0; i < ids.length; i += CHUNK) {
      const slice = ids.slice(i, i + CHUNK);
      const { error, count } = await c
        .from("transactions")
        .update(payload, { count: "exact" })
        .in("id", slice);
      if (error) {
        console.error("[supabase] bulkUpdateTransactions failed", {
          error,
          chunkStart: i,
          chunkSize: slice.length,
        });
        throw enrichSupabaseError(error, "transactions");
      }
      total += count ?? 0;
    }
    return total;
  }

  async deleteTransactionsByVendor(vendorId: string) {
    const c = sb();
    // Conta prima per restituire il numero — comodo per il toast. Gli id con
    // scontrino servono per pulire lo Storage dopo il delete (best-effort;
    // il limite 1000 righe di PostgREST qui è accettabile: eventuali orfani
    // nel bucket sono innocui).
    const { count, error: e1 } = await c
      .from("transactions")
      .select("*", { count: "exact", head: true })
      .eq("vendor_id", vendorId);
    if (e1) throw enrichSupabaseError(e1, "transactions");
    const { data: withReceipt } = await c
      .from("transactions")
      .select("id")
      .eq("vendor_id", vendorId)
      .not("receipt_image", "is", null);
    const { error: e2 } = await c
      .from("transactions")
      .delete()
      .eq("vendor_id", vendorId);
    if (e2) throw enrichSupabaseError(e2, "transactions");
    await this.removeReceiptImages(
      (withReceipt ?? []).map((r) => (r as { id: string }).id)
    );
    return count ?? 0;
  }

  async upsertBudget(b: BudgetEntry) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("budgets")
      .upsert({ ...toBudgetRow(b), user_id: uid }, { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertBudget failed", { error });
      throw enrichSupabaseError(error, "budgets");
    }
    return b;
  }

  async deleteBudget(id: string) {
    const { error } = await sb().from("budgets").delete().eq("id", id);
    if (error) throw error;
  }

  async upsertScanMemory(m: ScanMemory) {
    const uid = await this.userId();
    // onConflict sull'UNIQUE (user_id, fingerprint): due dispositivi possono
    // generare id diversi per lo stesso esercente — vince l'ultima scelta
    // (LWW via fv_lww_guard), senza duplicati né 23505.
    const { error } = await sb()
      .from("scan_memory")
      .upsert(
        { ...toScanMemoryRow(m), user_id: uid },
        { onConflict: "user_id,fingerprint" }
      );
    if (error) {
      console.error("[supabase] upsertScanMemory failed", { error });
      throw enrichSupabaseError(error, "scan_memory");
    }
    return m;
  }

  async upsertRecurringRule(r: RecurringRule) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("recurring_rules")
      .upsert({ ...toRecurringRuleRow(r), user_id: uid });
    if (error) {
      console.error("[supabase] upsertRecurringRule failed", { error });
      throw enrichSupabaseError(error, "recurring_rules");
    }
    return r;
  }

  async deleteRecurringRule(id: string) {
    // Prima si sganciano i movimenti già generati: sono spese realmente
    // avvenute e devono sopravvivere alla regola che le ha create. Farlo DOPO
    // la delete non funzionerebbe — non si saprebbe più quali erano.
    const { error: unlink } = await sb()
      .from("transactions")
      .update({ series_id: null, updated_at: new Date().toISOString() })
      .eq("series_id", id);
    if (unlink) throw enrichSupabaseError(unlink, "transactions");
    const { error } = await sb().from("recurring_rules").delete().eq("id", id);
    if (error) throw enrichSupabaseError(error, "recurring_rules");
  }

  async upsertPortfolio(p: Portfolio) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("investment_portfolios")
      .upsert({ ...toPortfolioRow(p), user_id: uid }, { onConflict: "id" });
    if (error) throw enrichSupabaseError(error, "investment_portfolios");
    return p;
  }

  async deletePortfolio(id: string) {
    // Cascade DB: investment_transactions.portfolio_id ON DELETE CASCADE →
    // transactions.investment_tx_id ON DELETE CASCADE. Basta cancellare il portfolio.
    const { error } = await sb().from("investment_portfolios").delete().eq("id", id);
    if (error) throw enrichSupabaseError(error, "investment_portfolios");
  }

  async upsertInvestmentAsset(a: InvestmentAsset) {
    const uid = await this.userId();
    const { data, error } = await sb()
      .from("investment_assets")
      .upsert({ ...toAssetRow(a), user_id: uid }, { onConflict: "id" })
      .select("*")
      .limit(1);
    if (error) throw enrichSupabaseError(error, "investment_assets");
    return data && data[0] ? fromAssetRow(data[0]) : a;
  }

  async upsertInvestmentTransaction(t: InvestmentTransaction, cashMovement: Transaction) {
    const uid = await this.userId();
    const c = sb();
    // Ordine: prima il trade (la cassa lo referenzia via investment_tx_id).
    const { error: e1 } = await c
      .from("investment_transactions")
      .upsert({ ...toInvestmentTxRow(t), user_id: uid }, { onConflict: "id" });
    if (e1) throw enrichSupabaseError(e1, "investment_transactions");
    const { error: e2 } = await c
      .from("transactions")
      .upsert({ ...toTxRow(cashMovement), user_id: uid }, { onConflict: "id" });
    if (e2) throw enrichSupabaseError(e2, "transactions");
    return { tx: t, cash: cashMovement };
  }

  async deleteInvestmentTransaction(id: string) {
    // La cassa collegata sparisce via ON DELETE CASCADE.
    const { error } = await sb().from("investment_transactions").delete().eq("id", id);
    if (error) throw enrichSupabaseError(error, "investment_transactions");
  }

  async clearAll() {
    await Promise.all([
      sb().from("transactions").delete().neq("id", ""),
      sb().from("budgets").delete().neq("id", ""),
      sb().from("scan_memory").delete().neq("id", ""),
      sb().from("recurring_rules").delete().neq("id", ""),
      sb().from("categories").delete().neq("id", ""),
      sb().from("vendors").delete().neq("id", ""),
      sb().from("accounts").delete().neq("id", ""),
    ]);
    // Svuota anche la cartella scontrini nel bucket (best-effort).
    try {
      const uid = await this.userId();
      const c = sb();
      for (;;) {
        const { data } = await c.storage
          .from(RECEIPTS_BUCKET)
          .list(uid, { limit: 100 });
        if (!data?.length) break;
        await c.storage
          .from(RECEIPTS_BUCKET)
          .remove(data.map((o) => `${uid}/${o.name}`));
        if (data.length < 100) break;
      }
    } catch {
      /* best-effort */
    }
  }
}

// -----------------------------------------------------------------------------
// Errori "umani": PostgREST tira oggetti opachi tipo
//   { message: 'Could not find the parent_id column…', code: 'PGRST204' }
//   { message: 'new row violates row-level security policy…', code: '42501' }
//   { message: 'permission denied for table…',           code: '42501' }
// I codici sopra sono i due più comuni quando l'app non riesce a INSERT/UPDATE.
// Trasformiamo l'oggetto in un Error con un messaggio che dice esattamente
// all'utente come risolvere (rieseguire lo SQL su Supabase).
// -----------------------------------------------------------------------------
function enrichSupabaseError(
  err: { message?: string; code?: string; details?: string; hint?: string },
  table: string
): Error {
  const msg = err?.message ?? "errore sconosciuto";
  const code = err?.code ?? "";
  if (code === "PGRST204" || /could not find/i.test(msg)) {
    return new Error(
      `Lo schema della tabella "${table}" non è aggiornato su Supabase. ` +
        `Esegui (o riesegui) gli script supabase_schema_v2.sql + ` +
        `supabase_multi_tenant.sql nella SQL Editor. Errore originale: ${msg}`
    );
  }
  if (code === "42501" || /row-level security|permission denied/i.test(msg)) {
    return new Error(
      `Supabase ha bloccato la scrittura su "${table}" per RLS. La sessione ` +
        `forse è scaduta — prova a fare logout e re-login. Se persiste, ` +
        `verifica che supabase_multi_tenant.sql sia stato applicato e che ` +
        `le RLS policy 'fv user *' esistano. Errore originale: ${msg}`
    );
  }
  // Errore generico: ritorna un Error con il messaggio leggibile.
  const e = new Error(msg);
  if (code) (e as Error & { code?: string }).code = code;
  return e;
}
