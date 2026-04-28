import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient as createBrowserSupabaseClient } from "../supabase/client";
import type {
  Account,
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
  Vendor,
} from "../types";
import { PRIMARY_ACCOUNT_ID, UNKNOWN_VENDOR_ID } from "../seed";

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

const fromAccountRow = (r: any): Account => ({
  id: r.id,
  name: r.name,
  color: r.color,
  initialBalance: Number(r.initial_balance ?? 0),
  createdAt: r.created_at,
});

const toAccountRow = (a: Account) => ({
  id: a.id,
  name: a.name,
  color: a.color,
  initial_balance: a.initialBalance,
  created_at: a.createdAt,
});

const fromCategoryRow = (r: any): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  parentId: r.parent_id ?? null,
  color: r.color,
  icon: r.icon,
  createdAt: r.created_at,
});

const toCategoryRow = (c: Category) => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  parent_id: c.parentId ?? null,
  color: c.color ?? null,
  icon: c.icon ?? null,
  created_at: c.createdAt,
});

const fromVendorRow = (r: any): Vendor => ({
  id: r.id,
  name: r.name,
  color: r.color ?? null,
  notes: r.notes ?? null,
  isSystem: Boolean(r.is_system),
  createdAt: r.created_at,
});

const toVendorRow = (v: Vendor) => ({
  id: v.id,
  name: v.name,
  color: v.color ?? null,
  notes: v.notes ?? null,
  is_system: Boolean(v.isSystem),
  created_at: v.createdAt,
});

const fromTxRow = (r: any): Transaction => ({
  id: r.id,
  date: r.date,
  kind: r.kind,
  accountId: r.account_id ?? PRIMARY_ACCOUNT_ID,
  categoryId: r.category_id,
  vendorId: r.vendor_id ?? null,
  vendor: r.vendor ?? "",
  amount: Number(r.amount),
  notes: r.notes,
  checked: r.checked,
  receiptImage: r.receipt_image,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toTxRow = (t: Transaction) => ({
  id: t.id,
  date: t.date,
  kind: t.kind,
  account_id: t.accountId,
  category_id: t.categoryId,
  vendor_id: t.vendorId ?? UNKNOWN_VENDOR_ID,
  vendor: t.vendor,
  amount: t.amount,
  notes: t.notes ?? null,
  checked: t.checked,
  receipt_image: t.receiptImage ?? null,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});

const fromBudgetRow = (r: any): BudgetEntry => ({
  id: r.id,
  monthKey: r.month_key,
  period: (r.period ?? "monthly") as BudgetEntry["period"],
  // null = budget complessivo (cross-conto). Lo manteniamo esplicitamente
  // null senza fallback al PRIMARY: i due hanno semantica diversa.
  accountId: r.account_id ?? null,
  categoryId: r.category_id,
  amount: Number(r.amount),
});

const toBudgetRow = (b: BudgetEntry) => ({
  id: b.id,
  month_key: b.monthKey,
  period: b.period,
  account_id: b.accountId, // può essere null (budget complessivo)
  category_id: b.categoryId,
  amount: b.amount,
});

export class SupabaseRepository implements Repository {
  isRemote = true;

  static available() {
    return isConfigured();
  }

  async load(): Promise<AppState> {
    const c = sb();
    const [accs, cats, vens, txs, bds] = await Promise.all([
      c.from("accounts").select("*").order("created_at"),
      c.from("categories").select("*").order("name"),
      c.from("vendors").select("*").order("name"),
      c.from("transactions").select("*").order("date", { ascending: false }),
      c.from("budgets").select("*"),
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
    return {
      accounts: (accs.data ?? []).map(fromAccountRow),
      categories: (cats.data ?? []).map(fromCategoryRow),
      vendors,
      transactions: (txs.data ?? []).map(fromTxRow),
      budgets: (bds.data ?? []).map(fromBudgetRow),
    };
  }

  async upsertAccount(a: Account) {
    const { error } = await sb()
      .from("accounts")
      .upsert(toAccountRow(a), { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertAccount failed", {
        error,
        payload: toAccountRow(a),
      });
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
    const { error } = await sb()
      .from("categories")
      .upsert(toCategoryRow(c), { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertCategory failed", {
        error,
        payload: toCategoryRow(c),
      });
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
    const { error } = await sb()
      .from("categories")
      .upsert(items.map(toCategoryRow), { onConflict: "id" });
    if (error) throw error;
    return items;
  }

  async upsertVendor(v: Vendor) {
    const { error } = await sb()
      .from("vendors")
      .upsert(toVendorRow(v), { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertVendor failed", {
        error,
        payload: toVendorRow(v),
      });
      throw enrichSupabaseError(error, "vendors");
    }
    return v;
  }

  async bulkInsertVendors(items: Vendor[]) {
    if (!items.length) return [];
    // L'indice `vendors_name_unique_lower` su Supabase rifiuterebbe i duplicati;
    // preempt-check lato client + ON CONFLICT DO NOTHING via upsert
    // (onConflict sulla colonna name lower-case non è gestita da PostgREST,
    // quindi inseriamo tutti e in caso di duplicati il DB rifiuta. Per evitare
    // errore, l'app dovrebbe pre-filtrare contro `state.vendors`).
    const { data, error } = await sb()
      .from("vendors")
      .upsert(items.map(toVendorRow), { onConflict: "id" })
      .select("*");
    if (error) {
      console.error("[supabase] bulkInsertVendors failed", { error });
      throw enrichSupabaseError(error, "vendors");
    }
    return (data ?? []).map(fromVendorRow);
  }

  async deleteVendor(id: string) {
    if (id === UNKNOWN_VENDOR_ID) {
      throw new Error('Non puoi eliminare il fornitore di sistema "Sconosciuto".');
    }
    const c = sb();
    // Sposta tutti i movimenti collegati al "Sconosciuto" prima di eliminare,
    // così la denormalizzazione (transactions.vendor) resta coerente con la
    // FK ON DELETE SET NULL (che invece imposterebbe vendor_id a null).
    const { error: e1 } = await c
      .from("transactions")
      .update({ vendor_id: UNKNOWN_VENDOR_ID, vendor: "Sconosciuto" })
      .eq("vendor_id", id);
    if (e1) throw e1;
    const { error: e2 } = await c.from("vendors").delete().eq("id", id);
    if (e2) throw e2;
  }

  async upsertTransaction(t: Transaction) {
    const { error } = await sb()
      .from("transactions")
      .upsert(toTxRow(t), { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertTransaction failed", {
        error,
        payload: toTxRow(t),
      });
      throw enrichSupabaseError(error, "transactions");
    }
    return t;
  }

  async deleteTransaction(id: string) {
    const { error } = await sb().from("transactions").delete().eq("id", id);
    if (error) throw error;
  }

  async deleteTransactionsByVendor(vendorId: string) {
    const c = sb();
    // Conta prima per restituire il numero — comodo per il toast.
    const { count, error: e1 } = await c
      .from("transactions")
      .select("*", { count: "exact", head: true })
      .eq("vendor_id", vendorId);
    if (e1) throw enrichSupabaseError(e1, "transactions");
    const { error: e2 } = await c
      .from("transactions")
      .delete()
      .eq("vendor_id", vendorId);
    if (e2) throw enrichSupabaseError(e2, "transactions");
    return count ?? 0;
  }

  async upsertBudget(b: BudgetEntry) {
    const { error } = await sb()
      .from("budgets")
      .upsert(toBudgetRow(b), { onConflict: "id" });
    if (error) {
      console.error("[supabase] upsertBudget failed", {
        error,
        payload: toBudgetRow(b),
      });
      throw enrichSupabaseError(error, "budgets");
    }
    return b;
  }

  async deleteBudget(id: string) {
    const { error } = await sb().from("budgets").delete().eq("id", id);
    if (error) throw error;
  }

  async clearAll() {
    await Promise.all([
      sb().from("transactions").delete().neq("id", ""),
      sb().from("budgets").delete().neq("id", ""),
      sb().from("categories").delete().neq("id", ""),
      sb().from("vendors").delete().neq("id", ""),
      sb().from("accounts").delete().neq("id", ""),
    ]);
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
        `Esegui (o riesegui) lo script supabase_schema_v2.sql nella SQL Editor. ` +
        `Errore originale: ${msg}`
    );
  }
  if (code === "42501" || /row-level security|permission denied/i.test(msg)) {
    return new Error(
      `Supabase ha bloccato la scrittura su "${table}" per RLS. Esegui lo script ` +
        `supabase_schema_v2.sql che crea le policy aperte per chiave anon. ` +
        `Errore originale: ${msg}`
    );
  }
  // Errore generico: ritorna un Error con il messaggio leggibile.
  const e = new Error(msg);
  if (code) (e as Error & { code?: string }).code = code;
  return e;
}
