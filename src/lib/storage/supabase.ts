import type { SupabaseClient } from "@supabase/supabase-js";
import { v4 as uuid } from "uuid";
import { createClient as createBrowserSupabaseClient } from "../supabase/client";
import {
  getKeySession,
  provisionKeys,
  unlockWithPassword,
  rewrapForNewPassword,
  rewrapWithOldPassword,
  createRecoveryCode,
  unlockWithRecoveryCode,
  type StoredKeys,
} from "../crypto-session";
import {
  decryptRow,
  decryptRows,
  decryptRowTryKeys,
  encryptRow,
  encryptedFieldsOf,
  looksEncrypted,
  mapRowsInBatches,
  KeysLockedError,
  MIGRATION_ORDER,
  type EncryptedTable,
} from "./crypto-rows";
import {
  openAccountKey,
  keyForAccount,
  createAccountKey,
  rememberAccountKey,
  clearKeyRing,
} from "./key-ring";
import {
  chunk,
  needsMigration,
  encryptBatchVerified,
  type MigrationProgress,
} from "./migrate-e2ee";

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
// Immagini scontrino — bucket privato "receipts", ORMAI IN SOLA LETTURA.
// -----------------------------------------------------------------------------
// La colonna transactions.receipt_image contiene solo il marker "@receipt".
// Il caricamento è stato TOLTO (vedi pushReceiptImage): le nuove immagini
// restano sul dispositivo e non arrivano mai qui. Il bucket sopravvive per le
// immagini caricate prima del cambio — si legge e si cancella, non si scrive
// più — e si svuota da sé man mano che i vecchi movimenti vengono eliminati.
const RECEIPTS_BUCKET = "receipts";

/** SELECT * di una tabella intera, a pagine da 1000.
 *
 *  PostgREST ha un tetto di 1000 righe per risposta e NON avvisa quando taglia:
 *  restituisce mille righe e un successo. Qualunque lettura destinata a coprire
 *  tutta una tabella deve passare da qui. */
async function selectAllPaginated(
  table: string
): Promise<Record<string, unknown>[]> {
  const PAGE = 1000;
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb()
      .from(table)
      .select("*")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const page = (data ?? []) as Record<string, unknown>[];
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

/** A quale conto/portafoglio appartiene una riga — cioè quale chiave la apre.
 *  Le tabelle che non appartengono a nessuno usano la chiave personale. */
function ownerAccountOf(
  table: EncryptedTable,
  row: Record<string, unknown>
): string | null {
  const field =
    table === "accounts" || table === "investment_portfolios"
      ? "id"
      : table === "investment_transactions"
        ? "portfolio_id"
        : table === "transactions" || table === "budgets" || table === "recurring_rules"
          ? "account_id"
          : null;
  if (!field) return null;
  const v = row[field];
  return typeof v === "string" ? v : null;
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
  async userId(): Promise<string> {
    if (!this.userIdPromise) {
      this.userIdPromise = (async () => {
        // ⚠️ `getSession()` e NON `getUser()`: il secondo è un giro di rete
        // (`/user`) su ogni avvio, ed era il percorso più battuto di tutti nei
        // log. Qui l'uid serve solo a timbrare `user_id` sulle righe che si
        // scrivono: se fosse sbagliato o scaduto, a rifiutare la scrittura è
        // comunque il server, che convalida il JWT e applica le RLS. Chiederlo
        // via rete non aggiunge nessuna garanzia e costa un'attesa — senza
        // rete, una lunga.
        const { data, error } = await sb().auth.getSession();
        const id = data.session?.user?.id;
        if (error || !id) {
          throw new Error(
            "Nessun utente loggato — impossibile leggere/scrivere dati protetti da RLS."
          );
        }
        return id;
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
    // ⚠️ Il conto nasce CON la sua chiave, come tutti gli altri. Prima nasceva
    // senza: i suoi movimenti finivano sotto la chiave personale e, il giorno
    // in cui il conto veniva condiviso, l'altro membro non poteva aprirli —
    // e nessuno avrebbe collegato la cosa alla registrazione, mesi prima.
    // Si riparava da sola alla prima migrazione, ma dipendere da una riparazione
    // per rispettare un'invariante e' come non averla.
    const ks = getKeySession();
    const accountRow: Record<string, unknown> = {
      ...toAccountRow(account),
      user_id: uid,
    };
    if (ks) {
      const { key, wrapped } = await createAccountKey(ks.personal);
      rememberAccountKey(account.id, key);
      accountRow.wrapped_key = wrapped;
    }
    const { error: e1 } = await c
      .from("accounts")
      .insert(ks ? await this.encryptOut("accounts", accountRow, account.id) : accountRow);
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
        .insert(await this.encryptOut("vendors", { ...toVendorRow(vendor), user_id: uid }));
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
      const { error: e3 } = await c.from("categories").insert(
        await Promise.all(
          categories.map((cat) =>
            this.encryptOut("categories", { ...toCategoryRow(cat), user_id: uid })
          )
        )
      );
      if (e3) throw enrichSupabaseError(e3, "categories");
    }

    return { account, vendor, categories };
  }

  // ---------------------------------------------------------------------------
  // Chiavi E2EE — lettura, creazione, sblocco
  // ---------------------------------------------------------------------------

  /** La riga `user_keys` dell'utente, o null se non ha ancora chiavi. */
  private async fetchStoredKeys(): Promise<StoredKeys | null> {
    const { data, error } = await sb()
      .from("user_keys")
      .select("wrapped_dek, public_key, wrapped_private_key, recovery_wrapped_dek, recovery_wrapped_private_key")
      .maybeSingle();
    // ⚠️ Un ERRORE non e' "nessuna chiave". Trattarli allo stesso modo era una
    // mina: chi chiama, non trovando chiavi, ne genera di NUOVE e sovrascrive
    // quelle buone — cioe' rende illeggibili per sempre i dati gia' cifrati.
    // Un problema di rete deve fermare tutto, non provocare una riscrittura.
    if (error) {
      // PGRST205 = tabella sconosciuta: migrazione SQL non applicata. Quello
      // si', e' legittimamente "questo progetto non ha ancora le chiavi".
      if (error.code === "PGRST205" || error.code === "42P01") return null;
      throw enrichSupabaseError(error, "user_keys");
    }
    return (data as StoredKeys | null) ?? null;
  }

  /** Crea le chiavi di un utente nuovo. Da chiamare alla registrazione, prima
   *  che venga scritto qualunque dato: così non nasce mai una riga in chiaro. */
  async createKeys(password: string): Promise<void> {
    const uid = await this.userId();
    const { stored } = await provisionKeys(password);
    const { error } = await sb()
      .from("user_keys")
      .upsert({ ...stored, user_id: uid }, { onConflict: "user_id" });
    if (error) throw enrichSupabaseError(error, "user_keys");
  }

  /** Sblocca le chiavi con la password. Restituisce `false` se l'utente non ha
   *  ancora chiavi — non è un errore: è ogni utente esistente prima che la
   *  migrazione giri, e l'app deve continuare a funzionare in chiaro. */
  async unlockKeys(password: string): Promise<boolean> {
    const stored = await this.fetchStoredKeys();
    if (!stored) return false;
    const { upgrade } = await unlockWithPassword(stored, password);
    // Righe create prima della coppia RSA: si completano da sole, in silenzio.
    if (upgrade) {
      const uid = await this.userId();
      await sb().from("user_keys").update(upgrade).eq("user_id", uid);
    }
    clearKeyRing();
    return true;
  }

  /** Genera il codice di recupero e deposita la SECONDA copia degli involucri,
   *  chiusa col codice invece che con la password.
   *
   *  ⚠️ Il codice torna una volta sola e non va conservato da nessuna parte,
   *  men che meno qui: se stesse sul server, chiunque legga il database
   *  aprirebbe tutto e la cifratura non varrebbe niente. */
  async createRecoveryCode(): Promise<string> {
    const uid = await this.userId();
    const { code, stored } = await createRecoveryCode();
    const { error } = await sb().from("user_keys").update(stored).eq("user_id", uid);
    if (error) throw enrichSupabaseError(error, "user_keys");
    return code;
  }

  /** Se questo account ha davvero un codice di recupero depositato.
   *  Serve a non offrire il rimedio a chi non può usarlo: senza involucro di
   *  recupero, quella schermata è solo un allarme rosso senza via d'uscita. */
  async hasRecoveryCode(): Promise<boolean> {
    const stored = await this.fetchStoredKeys();
    return stored?.recovery_wrapped_dek != null;
  }

  /** L'ultima rete: apre le chiavi col codice e le rimette subito sotto la
   *  password attuale.
   *
   *  Il secondo passo non è un di più — senza, il codice servirebbe di nuovo
   *  a ogni accesso, e un codice usato tante volte è un codice che prima o poi
   *  finisce in un blocco note. */
  async unlockWithRecovery(code: string, currentPassword: string): Promise<void> {
    const stored = await this.fetchStoredKeys();
    if (!stored) throw new Error("Questo account non ha chiavi da recuperare");
    await unlockWithRecoveryCode(stored, code);
    const uid = await this.userId();
    const rewrapped = await rewrapForNewPassword(currentPassword);
    const { error } = await sb().from("user_keys").update(rewrapped).eq("user_id", uid);
    if (error) throw enrichSupabaseError(error, "user_keys");
    clearKeyRing();
  }

  /** Cambio password fatto BENE: si esibisce la **vecchia**, si riaprono gli
   *  involucri con quella e si richiudono con la nuova. Non dipende dal
   *  Keychain né da una sessione sbloccata: funziona su qualunque dispositivo,
   *  anche appena installato.
   *
   *  Una vecchia password sbagliata fa **lanciare prima di scrivere**: è la
   *  verifica, non un effetto collaterale.
   *
   *  Restituisce gli involucri PRECEDENTI, perché chi chiama possa rimetterli
   *  se il cambio password vero e proprio non riesce (`restoreKeys`). `null`
   *  se l'account non ha chiavi: non c'è niente da re-incartare. */
  async rewrapKeysWithOldPassword(
    oldPassword: string,
    newPassword: string
  ): Promise<Pick<StoredKeys, "wrapped_dek" | "wrapped_private_key"> | null> {
    const stored = await this.fetchStoredKeys();
    if (!stored) return null;
    const next = await rewrapWithOldPassword(stored, oldPassword, newPassword);
    const uid = await this.userId();
    const { error } = await sb().from("user_keys").update(next).eq("user_id", uid);
    if (error) throw enrichSupabaseError(error, "user_keys");
    return {
      wrapped_dek: stored.wrapped_dek,
      wrapped_private_key: stored.wrapped_private_key,
    };
  }

  /** Rimette gli involucri com'erano. Serve solo a annullare un
   *  `rewrapKeysWithOldPassword` quando il passo successivo fallisce: senza,
   *  resterebbero chiusi con una password che non è mai diventata quella
   *  d'accesso, e l'utente non aprirebbe più niente. */
  async restoreKeys(
    previous: Pick<StoredKeys, "wrapped_dek" | "wrapped_private_key">
  ): Promise<void> {
    const uid = await this.userId();
    const { error } = await sb().from("user_keys").update(previous).eq("user_id", uid);
    if (error) throw enrichSupabaseError(error, "user_keys");
  }

  /** Re-incarta le chiavi già aperte con una password nuova, senza toccare i
   *  dati: cambia solo l'involucro, non i 4482 movimenti dentro.
   *
   *  Restituisce `false` se non c'era niente da re-incartare (account senza
   *  chiavi): non è un errore, è l'account che non ha ancora cifrato niente e
   *  per cui una password nuova non cambia nulla. */
  async rewrapKeys(newPassword: string): Promise<boolean> {
    if (!(await this.fetchStoredKeys())) return false;
    const uid = await this.userId();
    const rewrapped = await rewrapForNewPassword(newPassword);
    const { error } = await sb().from("user_keys").update(rewrapped).eq("user_id", uid);
    if (error) throw enrichSupabaseError(error, "user_keys");
    return true;
  }

  // ---------------------------------------------------------------------------
  // Migrazione: accendere la cifratura sui dati che esistono già
  // ---------------------------------------------------------------------------

  /** L'ultimo errore della migrazione, per poterlo mostrare invece di lasciarlo
   *  morire in una console che sul telefono nessuno apre. */
  lastMigrationError: string | null = null;

  /** Cifra tutto ciò che è ancora in chiaro. Idempotente e riprendibile: si può
   *  interrompere e richiamare, e riparte da dove serve.
   *
   *  ⚠️ Richiede chiavi sbloccate. Gira sul CLIENT perché le chiavi non
   *  lasciano il dispositivo — non esiste una versione SQL di questa
   *  operazione. */
  async migrateToE2EE(
    onProgress?: (p: MigrationProgress) => void
  ): Promise<{ table: EncryptedTable; migrated: number }[]> {
    const ks = getKeySession();
    if (!ks) throw new Error("Chiavi bloccate: la migrazione non può iniziare");
    const c = sb();
    const uid = await this.userId();
    const summary: { table: EncryptedTable; migrated: number }[] = [];

    // PRIMA di tutto: ogni conto e portafoglio deve avere la sua chiave. Senza,
    // i movimenti non saprebbero con cosa cifrarsi e finirebbero sotto la
    // chiave personale — cioè illeggibili a chi riceve il conto condiviso.
    for (const t of ["accounts", "investment_portfolios"] as const) {
      const { data } = await c.from(t).select("id, wrapped_key");
      for (const row of (data ?? []) as { id: string; wrapped_key: string | null }[]) {
        if (row.wrapped_key) {
          // ⚠️ NON basta saltare: la chiave esiste ma non e' ancora APERTA, e
          // senza il portachiavi popolato i movimenti di questo conto
          // verrebbero cifrati con la chiave PERSONALE — illeggibili a chi
          // riceve il conto condiviso, e senza nessun sintomo fino a quel
          // giorno. Succedeva a ogni migrazione ripresa.
          await openAccountKey(row.id, row.wrapped_key, ks.personal);
          continue;
        }
        const { key, wrapped } = await createAccountKey(ks.personal);
        const { error } = await c.from(t).update({ wrapped_key: wrapped }).eq("id", row.id);
        if (error) throw enrichSupabaseError(error, t);
        rememberAccountKey(row.id, key);
      }
    }

    for (const table of MIGRATION_ORDER) {
      const fields = encryptedFieldsOf(table);
      if (fields.length === 0) continue;
      // ⚠️ PAGINATO. PostgREST tronca ogni SELECT a 1000 righe: con
      // `select("*")` secco la migrazione avrebbe toccato i primi 1000
      // movimenti e lasciato gli altri 3482 in chiaro PER SEMPRE, senza dare
      // nessun errore. È la stessa trappola documentata per `load()`.
      let rows: Record<string, unknown>[] = [];
      try {
        rows = await selectAllPaginated(table);
      } catch {
        // Tabella assente (migrazione SQL non applicata su questo progetto):
        // si salta, non si interrompe tutto il resto.
        summary.push({ table, migrated: 0 });
        continue;
      }
      // Non basta "ha campi in chiaro": vanno riprese anche le righe cifrate
      // con la chiave sbagliata, che sono gia' cifrate e quindi invisibili a
      // `needsMigration`. Si riconoscono provando ad aprirle con la chiave che
      // spetta loro: se non si apre, va rifatta.
      const todo: Record<string, unknown>[] = [];
      for (const r of rows) {
        if (needsMigration(table, [r], fields).length > 0) {
          todo.push(r);
          continue;
        }
        const owner = ownerAccountOf(table, r);
        const k = keyForAccount(owner, ks.personal);
        if (k === ks.personal) continue; // gia' sotto la chiave giusta
        try {
          await decryptRow(table, r, k);
        } catch {
          todo.push(r); // cifrata con un'altra chiave: da normalizzare
        }
      }
      let done = 0;
      for (const batch of chunk(todo)) {
        const keyed = new Map<CryptoKey, Record<string, unknown>[]>();
        for (const r of batch) {
          const owner = ownerAccountOf(table, r);
          const k = keyForAccount(owner, ks.personal);
          const list = keyed.get(k) ?? [];
          list.push(r);
          keyed.set(k, list);
        }
        const encrypted: Record<string, unknown>[] = [];
        for (const [k, list] of keyed) {
          // NORMALIZZA: si riporta prima la riga in chiaro provando anche la
          // chiave personale, poi la si ricifra con quella che le spetta. Senza
          // questo passaggio, una riga finita sotto la chiave sbagliata ci
          // resterebbe per sempre — `encryptRow` salta cio' che e' gia' cifrato
          // e non si accorgerebbe che e' cifrato MALE.
          const plain: Record<string, unknown>[] = [];
          for (const r of list) {
            plain.push(
              await decryptRowTryKeys(table, r, k === ks.personal ? [k] : [k, ks.personal])
            );
          }
          encrypted.push(...(await encryptBatchVerified(table, plain, k)));
        }
        const { error: wErr } = await c
          .from(table)
          .upsert(encrypted.map((r) => ({ ...r, user_id: uid })), { onConflict: "id" });
        if (wErr) throw enrichSupabaseError(wErr, table);
        done += batch.length;
        onProgress?.({ table, done, total: todo.length });
      }
      summary.push({ table, migrated: done });
    }
    return summary;
  }

  async load(): Promise<AppState> {
    // Serializza le chiamate sovrapposte (vedi loadPromise).
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this.loadInner().finally(() => {
      this.loadPromise = null;
    });
    return this.loadPromise;
  }

  // ---------------------------------------------------------------------------
  // Cifratura end-to-end — aggancio al percorso dei dati
  // ---------------------------------------------------------------------------
  // INERTE finché le chiavi non esistono: senza sessione sbloccata questi
  // metodi restituiscono le righe intatte. È ciò che permette di avere il
  // percorso già in piedi mentre i dati sono ancora in chiaro, e di accenderlo
  // con la migrazione invece che con un rilascio "tutto o niente".


  /** Aggiorna dei movimenti includendo campi CIFRATI.
   *
   *  ⚠️ Non si può fare con una `update` sola: la chiave cambia da conto a
   *  conto, quindi un unico cifrato sarebbe illeggibile per tutti i conti
   *  tranne uno. Si raggruppa per conto e si scrive un gruppo per volta.
   *
   *  `plain` sono i campi COME LI VEDE L'UTENTE: quelli cifrabili vengono
   *  chiusi qui, gli altri passano intatti. */
  private async updateTxWithEncrypted(
    ids: string[],
    plain: Record<string, unknown>,
    forcedAccountId?: string | null
  ): Promise<number> {
    if (ids.length === 0) return 0;
    const c = sb();
    // Se il cambio sposta tutto su un conto solo, la chiave è quella e basta.
    let groups: Map<string | null, string[]>;
    if (forcedAccountId !== undefined) {
      groups = new Map([[forcedAccountId, ids]]);
    } else {
      const { data, error } = await c
        .from("transactions")
        .select("id, account_id")
        .in("id", ids);
      if (error) throw enrichSupabaseError(error, "transactions");
      groups = new Map();
      for (const r of (data ?? []) as { id: string; account_id: string | null }[]) {
        const k = r.account_id;
        const cur = groups.get(k);
        if (cur) cur.push(r.id);
        else groups.set(k, [r.id]);
      }
    }
    let total = 0;
    for (const [accountId, groupIds] of groups) {
      const payload = await this.encryptOut("transactions", plain, accountId);
      const { error, count } = await c
        .from("transactions")
        .update(payload, { count: "exact" })
        .in("id", groupIds);
      if (error) throw enrichSupabaseError(error, "transactions");
      total += count ?? groupIds.length;
    }
    return total;
  }

  /** Sposta righe su un altro conto RICIFRANDOLE con la chiave di destinazione.
   *
   *  ⚠️ Cambiare `account_id` e basta non è una scorciatoia, è una perdita di
   *  dati. I campi cifrati di queste tabelle sono chiusi con la chiave del
   *  CONTO (vedi `ownerAccountOf`): appena la riga cambia padrone, `load()`
   *  prova la chiave del conto NUOVO e poi la personale, nessuna delle due
   *  apre, e il caricamento si interrompe. Finché il conto di partenza esiste
   *  il danno è reversibile — la sua chiave è ancora nel suo `wrapped_key`. Ma
   *  se il conto viene eliminato quell'involucro sparisce con lui, e quelle
   *  righe non si riaprono più: non "fino al prossimo avvio", mai.
   *
   *  ⚠️ Vale per i MOVIMENTI **e per i BUDGET**. Darlo per scontato è già
   *  costato una svista: i budget sembrano anagrafica e invece stanno in
   *  `ownerAccountOf` come i movimenti. Prima di aggiungere una tabella qui,
   *  guardare là.
   *
   *  Righe intere e non i soli campi cifrati: un `upsert` parziale ripiegerebbe
   *  su un INSERT a cui mancano le colonne NOT NULL. */
  private async moveRowsToAccount(
    table: "transactions" | "budgets" | "recurring_rules",
    ids: string[],
    toAccountId: string
  ): Promise<void> {
    if (ids.length === 0) return;
    const c = sb();
    const stamp = new Date().toISOString();
    const ks = getKeySession();
    if (!ks) {
      // Nessuna chiave in sessione: le righe sono in chiaro (account non ancora
      // migrato) e spostarle non richiede altro.
      for (const slice of chunk(ids, 500)) {
        const { error } = await c
          .from(table)
          .update({ account_id: toAccountId, updated_at: stamp })
          .in("id", slice);
        if (error) throw enrichSupabaseError(error, table);
      }
      return;
    }
    const dest = keyForAccount(toAccountId, ks.personal);
    for (const slice of chunk(ids, 200)) {
      const { data, error } = await c.from(table).select("*").in("id", slice);
      if (error) throw enrichSupabaseError(error, table);
      const rows = (data ?? []) as Record<string, unknown>[];
      const out: Record<string, unknown>[] = [];
      for (const row of rows) {
        const from = typeof row.account_id === "string" ? row.account_id : null;
        const src = keyForAccount(from, ks.personal);
        // `allowPlain`: un conto non ancora migrato ha le righe in chiaro, e
        // spostarle dev'essere possibile lo stesso — sono nostre e stanno per
        // essere cifrate. In lettura vale la regola opposta.
        const plain = await decryptRowTryKeys(
          table,
          row,
          src === ks.personal ? [src] : [src, ks.personal],
          true
        );
        out.push({
          ...(await encryptRow(table, plain, dest)),
          account_id: toAccountId,
          updated_at: stamp,
        });
      }
      if (out.length === 0) continue;
      const { error: e2 } = await c.from(table).upsert(out, { onConflict: "id" });
      if (e2) throw enrichSupabaseError(e2, table);
    }
  }

  /** Gli id di tutte le righe di un conto, PAGINATI: `.select()` tronca a 1000
   *  e restituisce comunque un successo, quindi senza pagine un conto con più
   *  di mille movimenti ne lascerebbe indietro una parte — cifrata con una
   *  chiave che sta per essere distrutta. */
  private async idsForAccount(
    table: "transactions" | "budgets" | "recurring_rules",
    accountId: string
  ): Promise<string[]> {
    const out: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb()
        .from(table)
        .select("id")
        .eq("account_id", accountId)
        .order("id")
        .range(from, from + 999);
      if (error) throw enrichSupabaseError(error, table);
      const page = (data ?? []) as { id: string }[];
      out.push(...page.map((r) => r.id));
      if (page.length < 1000) return out;
    }
  }

  /** Senza chiavi le righe escono com'erano — ed è voluto: è ciò che permette
   *  a un account non ancora migrato di funzionare in chiaro, e alla
   *  migrazione di girare su uno stato misto.
   *
   *  ⚠️ Ma se sono già CIFRATE, restituirle intatte non è tolleranza: è dare
   *  in pasto all'app degli involucri al posto degli importi. Meglio
   *  interrompere e far dire all'interfaccia cosa è successo — un'app vuota
   *  con una spiegazione è recuperabile, saldi sbagliati no. */
  private refuseIfEncryptedOr<T extends object>(table: EncryptedTable, rows: T[]): T[] {
    if (looksEncrypted(table, rows)) throw new KeysLockedError();
    return rows;
  }

  /** Le righe dei CONTI, in due tempi: prima si apre la chiave di ciascuno
   *  (l'involucro `wrapped_key` si apre con la personale), poi si decifrano
   *  nome e saldo con la chiave del conto — che è quella che i membri di un
   *  gruppo ricevono. Va fatto PRIMA di tutto il resto: senza le chiavi dei
   *  conti aperte, i movimenti non saprebbero con cosa decifrarsi. */
  private async decryptAccountRows<T extends { id: string; wrapped_key?: string | null }>(
    rows: T[]
  ): Promise<T[]> {
    const ks = getKeySession();
    if (!ks) return this.refuseIfEncryptedOr("accounts", rows);
    const out: T[] = [];
    for (const r of rows) {
      const key = await openAccountKey(r.id, r.wrapped_key, ks.personal);
      const [dec] = await decryptRows("accounts", [r], key);
      out.push(dec);
    }
    return out;
  }

  /** Righe che appartengono a un conto: ognuna con la chiave del proprio. */
  private async decryptByAccount<T extends object>(
    table: EncryptedTable,
    rows: T[],
    accountField: string
  ): Promise<T[]> {
    const ks = getKeySession();
    if (!ks) return this.refuseIfEncryptedOr(table, rows);
    // ⚠️ A LOTTI, non tutte insieme: questa è la tabella dei movimenti, la più
    // numerosa. Con `Promise.all` su tutte le righe il telefono metteva in volo
    // migliaia di decifrature contemporanee e il sistema uccideva il processo
    // del WebView — l'app si chiudeva da sola, senza errore. Vedi CRYPTO_BATCH.
    return mapRowsInBatches(rows, (r) => {
      const owner = (r as Record<string, unknown>)[accountField];
      const key = keyForAccount(typeof owner === "string" ? owner : null, ks.personal);
      // La personale come RIPIEGO: durante la migrazione una riga puo' essere
      // finita sotto di lei invece che sotto quella del conto. Senza questo,
      // `load()` si interrompeva e l'app appariva vuota.
      return decryptRowTryKeys(table, r, key === ks.personal ? [key] : [key, ks.personal]);
    });
  }

  /** Righe che non si condividono: chiave personale. */
  private async decryptPersonal<T extends object>(
    table: EncryptedTable,
    rows: T[]
  ): Promise<T[]> {
    const ks = getKeySession();
    if (!ks) return this.refuseIfEncryptedOr(table, rows);
    return decryptRows(table, rows, ks.personal);
  }

  /** In scrittura: la riga esce cifrata con la chiave giusta. `accountId` null
   *  significa "usa la personale". */
  private async encryptOut<T extends object>(
    table: EncryptedTable,
    row: T,
    accountId?: string | null
  ): Promise<T> {
    const ks = getKeySession();
    if (!ks) return row;
    return encryptRow(table, row, keyForAccount(accountId, ks.personal));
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

    // E2EE — l'ordine NON è arbitrario: i conti per primi, perché aprono le
    // chiavi con cui tutto il resto si decifra. Inerte senza sessione sbloccata.
    const accRows = await this.decryptAccountRows(accs.data ?? []);
    const catRows = await this.decryptPersonal("categories", cats.data ?? []);
    const venRows = vens.error ? [] : await this.decryptPersonal("vendors", vens.data ?? []);
    const txRows = await this.decryptByAccount("transactions", txs.data ?? [], "account_id");
    const bdgRows = await this.decryptByAccount("budgets", bds.data ?? [], "account_id");
    const rrlRows = rrl.error
      ? []
      : await this.decryptByAccount("recurring_rules", rrl.data ?? [], "account_id");
    const pfRows = pfs.error
      ? []
      : await this.decryptAccountRows(pfs.data ?? []);
    const iasRows = ias.error ? [] : await this.decryptPersonal("investment_assets", ias.data ?? []);
    const itxRows = itx.error
      ? []
      : await this.decryptByAccount("investment_transactions", itx.data ?? [], "portfolio_id");
    const smRows = smem.error ? [] : await this.decryptPersonal("scan_memory", smem.data ?? []);
    // Per vendors, se la tabella non esiste ancora (utente non ha rieseguito
    // lo schema), restituiamo un array vuoto e lasciamo che la UI proponga il
    // fix one-click. Non blocchiamo il load delle altre entità.
    const vendors: Vendor[] = venRows.map(fromVendorRow);
    if (txs.error) throw txs.error;
    if (bds.error) throw bds.error;
    // Le tabelle investimenti potrebbero non esistere se la migrazione non è
    // ancora stata applicata (stessa guardia usata per vendors).
    const portfolios: Portfolio[] = pfRows.map(fromPortfolioRow);
    const investmentAssets: InvestmentAsset[] = iasRows.map(fromAssetRow);
    const investmentTransactions: InvestmentTransaction[] = itxRows.map(fromInvestmentTxRow);
    // scan_memory può non esistere se la migrazione v9 non è stata applicata.
    const scanMemory: ScanMemory[] = smRows.map(fromScanMemoryRow);
    // recurring_rules può non esistere se la migrazione v12 non è stata applicata.
    const recurringRules: RecurringRule[] = rrlRows.map(fromRecurringRuleRow);

    const accounts = accRows.map(fromAccountRow);
    const categories = catRows.map(fromCategoryRow);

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
      transactions: txRows.map(fromTxRow),
      budgets: bdgRows.map(fromBudgetRow),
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
      .insert({ ...(await this.encryptOut("vendors", toVendorRow(v))), user_id: uid });
    if (error) throw enrichSupabaseError(error, "vendors");
    return v;
  }

  async upsertAccount(a: Account) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("accounts")
      .upsert({ ...(await this.encryptOut("accounts", toAccountRow(a), a.id)), user_id: uid }, { onConflict: "id" });
    if (error) {
      // SEC: niente payload nei log — contiene PII (nome conto, saldo).
      // Error code + table sono sufficienti per debug.
      console.error("[supabase] upsertAccount failed", { error });
      throw enrichSupabaseError(error, "accounts");
    }
    return a;
  }

  /** `moveTo` assente = operazione in coda da una versione precedente: il primo
   *  conto rimasto, come allora. */
  async deleteAccount(id: string, moveTo?: string | null) {
    const c = sb();
    if (moveTo === null) {
      await this.bulkDeleteTransactions(await this.idsForAccount("transactions", id));
      const { error } = await c.from("budgets").delete().eq("account_id", id);
      if (error) throw enrichSupabaseError(error, "budgets");
      // I ricorrenti li porta via il database (FK ON DELETE CASCADE).
    } else {
      let to = moveTo;
      if (to === undefined) {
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
        to = others[0].id as string;
      }
      // Movimenti, budget e ricorrenti si spostano RICIFRATI: sono chiusi con la
      // chiave del conto che sta per essere eliminato, e fra poche righe quella
      // chiave non esisterà più. I ricorrenti non vanno lasciati alla FK: la
      // cancellazione a cascata fermerebbe in silenzio un abbonamento.
      for (const table of ["transactions", "budgets", "recurring_rules"] as const) {
        await this.moveRowsToAccount(table, await this.idsForAccount(table, id), to);
      }
    }
    const { error: e4 } = await c.from("accounts").delete().eq("id", id);
    if (e4) throw e4;
  }

  async upsertCategory(c: Category) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("categories")
      .upsert({ ...(await this.encryptOut("categories", toCategoryRow(c))), user_id: uid }, { onConflict: "id" });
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
        await Promise.all(items.map(async (c) => ({ ...(await this.encryptOut("categories", toCategoryRow(c))), user_id: uid }))),
        { onConflict: "id" }
      );
    if (error) throw error;
    return items;
  }

  async upsertVendor(v: Vendor) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("vendors")
      .upsert({ ...(await this.encryptOut("vendors", toVendorRow(v))), user_id: uid }, { onConflict: "id" });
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
        await Promise.all(items.map(async (v) => ({ ...(await this.encryptOut("vendors", toVendorRow(v))), user_id: uid }))),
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
    // ⚠️ `vendor` e' il nome denormalizzato, ed e' un campo cifrato: scriverlo
    // grezzo lasciava una riga in chiaro dentro una tabella cifrata. Serve la
    // chiave del conto di ciascun movimento, quindi si passa dal
    // raggruppamento — e le righe si leggono PAGINATE, perche' PostgREST
    // tronca a 1000 e i movimenti oltre resterebbero legati a un fornitore
    // che non esiste piu'.
    const toMove: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await c
        .from("transactions")
        .select("id")
        .eq("vendor_id", id)
        .order("id")
        .range(from, from + 999);
      if (error) throw enrichSupabaseError(error, "transactions");
      const page = (data ?? []) as { id: string }[];
      toMove.push(...page.map((r) => r.id));
      if (page.length < 1000) break;
    }
    for (let i = 0; i < toMove.length; i += 500) {
      await this.updateTxWithEncrypted(toMove.slice(i, i + 500), {
        vendor_id: systemVendor.id,
        vendor: systemVendor.name,
      });
    }
    const { error: e2 } = await c.from("vendors").delete().eq("id", id);
    if (e2) throw e2;
  }

  /** Le immagini scontrino NON si caricano più: restano sul dispositivo.
   *
   *  Sono il dato più rivelatore che l'app tocchi — luogo, ora, abitudini, e
   *  se è uno scontrino di farmacia si sconfina nell'art. 9 GDPR (salute).
   *  Sono anche l'unico dato che il server non ha alcun bisogno di vedere: la
   *  riga del movimento, che è ciò che serve a report e budget, viaggia
   *  comunque. Togliendole dal bucket, la categoria più delicata smette
   *  semplicemente di esistere lato nostro.
   *
   *  Il PULL resta attivo (`pullReceiptImages`): chi ha già immagini caricate
   *  se le ritrova e non perde niente. Il bucket si svuota da sé man mano che
   *  i vecchi movimenti vengono eliminati.
   *
   *  Costo accettato: uno scontrino fotografato sul telefono non compare sul
   *  tablet, e si perde reinstallando l'app. Il movimento no.
   *
   *  ponytail: metodo tenuto al posto della cancellazione dei call site — se
   *  la E2EE arriverà, qui dentro tornerà un upload, ma cifrato.
   */
  private async pushReceiptImage(_uid: string, _t: Transaction): Promise<void> {
    return;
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
      .upsert({ ...(await this.encryptOut("transactions", toTxRow(t), t.accountId)), user_id: uid }, { onConflict: "id" });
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
          await Promise.all(slice.map(async (t) => ({ ...(await this.encryptOut("transactions", toTxRow(t), t.accountId)), user_id: uid }))),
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

    // ⚠️ `vendor`, `amount` e `notes` sono campi CIFRATI. Scritti così com'era
    // prima, ogni modifica in blocco mandava al server gli importi veri — cioè
    // proprio il dato che tutta questa cifratura esiste per nascondere.
    // Vanno chiusi con la chiave del conto di ogni riga, che puo' essere
    // diversa: se ne occupa `updateTxWithEncrypted`.
    // ⚠️ PRIMA di tutto il resto: se cambia il conto, le righe vanno ricifrate
    // con la chiave di destinazione. `updateTxWithEncrypted` chiude con la
    // chiave giusta i campi che sta SCRIVENDO, ma quelli che restano sulla riga
    // (di solito l'importo) sono ancora chiusi con la chiave del conto di
    // partenza, e nessuno andrà più a cercarla. Spostare senza ricifrare
    // rendeva illeggibile ogni movimento spostato in blocco.
    if (changes.accountId !== undefined && changes.accountId !== null) {
      await this.moveRowsToAccount("transactions", ids, changes.accountId);
    }

    const hasSecret =
      changes.vendor !== undefined ||
      changes.amount !== undefined ||
      changes.notes !== undefined;
    if (hasSecret) {
      let total = 0;
      for (let i = 0; i < ids.length; i += 500) {
        total += await this.updateTxWithEncrypted(
          ids.slice(i, i + 500),
          payload,
          // Se il cambio sposta anche il conto, la chiave e' quella di
          // destinazione: le righe finiranno la' e devono aprirsi la'.
          changes.accountId !== undefined ? changes.accountId : undefined
        );
      }
      return total;
    }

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
      .upsert({ ...(await this.encryptOut("budgets", toBudgetRow(b), b.accountId)), user_id: uid }, { onConflict: "id" });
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
        { ...(await this.encryptOut("scan_memory", toScanMemoryRow(m))), user_id: uid },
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
      .upsert({ ...(await this.encryptOut("recurring_rules", toRecurringRuleRow(r), r.accountId)), user_id: uid });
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
      .upsert({ ...(await this.encryptOut("investment_portfolios", toPortfolioRow(p), p.id)), user_id: uid }, { onConflict: "id" });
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
      .upsert({ ...(await this.encryptOut("investment_assets", toAssetRow(a))), user_id: uid }, { onConflict: "id" })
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
      .upsert({ ...(await this.encryptOut("investment_transactions", toInvestmentTxRow(t), t.portfolioId)), user_id: uid }, { onConflict: "id" });
    if (e1) throw enrichSupabaseError(e1, "investment_transactions");
    const { error: e2 } = await c
      .from("transactions")
      // ⚠️ Cifrato come qualunque altro movimento. Senza questo, ogni acquisto
      // o vendita scriveva sul server l'importo IN CHIARO della cassa
      // collegata — cioè esattamente il dato che la cifratura esiste per
      // nascondere.
      .upsert(
        {
          ...(await this.encryptOut("transactions", toTxRow(cashMovement), cashMovement.accountId)),
          user_id: uid,
        },
        { onConflict: "id" }
      );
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
