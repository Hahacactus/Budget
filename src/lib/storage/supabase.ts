import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient as createBrowserSupabaseClient } from "../supabase/client";
import type {
  Account,
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
} from "../types";
import { PRIMARY_ACCOUNT_ID } from "../seed";

/**
 * Schema atteso (vedi supabase_schema_v2.sql per lo script di migrazione completo):
 *  - accounts(id uuid pk, name text, color text, initial_balance numeric, created_at timestamptz)
 *  - categories(id uuid pk, name text, kind text, color text, icon text, created_at timestamptz)
 *  - transactions(id uuid pk, date date, kind text, account_id uuid, category_id uuid, vendor text,
 *                 amount numeric, notes text, checked bool, receipt_image text,
 *                 created_at timestamptz, updated_at timestamptz)
 *  - budgets(id uuid pk, month_key text, account_id uuid, category_id uuid, amount numeric)
 */

function isConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

let client: SupabaseClient | null = null;

/**
 * Lazy singleton del client Supabase browser. Lo prendiamo dal modulo
 * supabase/client che usa @supabase/ssr → la sessione viene letta dai cookie
 * e iniettata in ogni richiesta. Quindi appena l'utente fa login, le query
 * dello store partono come "authenticated" e passano la RLS.
 */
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

const fromTxRow = (r: any): Transaction => ({
  id: r.id,
  date: r.date,
  kind: r.kind,
  accountId: r.account_id ?? PRIMARY_ACCOUNT_ID,
  categoryId: r.category_id,
  vendor: r.vendor,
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
  // Default "monthly" per retrocompatibilità con budget esistenti pre-v3.
  period: (r.period ?? "monthly") as BudgetEntry["period"],
  accountId: r.account_id ?? PRIMARY_ACCOUNT_ID,
  categoryId: r.category_id,
  amount: Number(r.amount),
});

const toBudgetRow = (b: BudgetEntry) => ({
  id: b.id,
  month_key: b.monthKey,
  period: b.period,
  account_id: b.accountId,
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
    const [accs, cats, txs, bds] = await Promise.all([
      c.from("accounts").select("*").order("created_at"),
      c.from("categories").select("*").order("name"),
      c.from("transactions").select("*").order("date", { ascending: false }),
      c.from("budgets").select("*"),
    ]);
    if (accs.error) throw accs.error;
    if (cats.error) throw cats.error;
    if (txs.error) throw txs.error;
    if (bds.error) throw bds.error;
    return {
      accounts: (accs.data ?? []).map(fromAccountRow),
      categories: (cats.data ?? []).map(fromCategoryRow),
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
    // Safety lato server: il client ha già controllato che ce n'è almeno un altro.
    // Qui spostiamo le transactions e i budgets del conto eliminato sul primo
    // conto rimanente. Lo facciamo in 3 passi (UPDATE x2, DELETE) per non perdere dati.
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
  // Allego il code se presente, utile per debug futuri
  if (code) (e as Error & { code?: string }).code = code;
  return e;
}
