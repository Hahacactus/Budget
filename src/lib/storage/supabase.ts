import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AppState,
  BudgetEntry,
  Category,
  Repository,
  Transaction,
} from "../types";

/**
 * Schema atteso (vedi README per SQL completo):
 *  - categories(id uuid pk, name text, kind text, color text, icon text, created_at timestamptz)
 *  - transactions(id uuid pk, date date, kind text, category_id uuid, vendor text,
 *                 amount numeric, notes text, checked bool, receipt_image text,
 *                 created_at timestamptz, updated_at timestamptz)
 *  - budgets(id uuid pk, month_key text, category_id uuid, amount numeric)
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
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return client;
}

const fromCategoryRow = (r: any): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  color: r.color,
  icon: r.icon,
  createdAt: r.created_at,
});

const toCategoryRow = (c: Category) => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  color: c.color ?? null,
  icon: c.icon ?? null,
  created_at: c.createdAt,
});

const fromTxRow = (r: any): Transaction => ({
  id: r.id,
  date: r.date,
  kind: r.kind,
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
  categoryId: r.category_id,
  amount: Number(r.amount),
});

const toBudgetRow = (b: BudgetEntry) => ({
  id: b.id,
  month_key: b.monthKey,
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
    const [cats, txs, bds] = await Promise.all([
      c.from("categories").select("*").order("name"),
      c.from("transactions").select("*").order("date", { ascending: false }),
      c.from("budgets").select("*"),
    ]);
    if (cats.error) throw cats.error;
    if (txs.error) throw txs.error;
    if (bds.error) throw bds.error;
    return {
      categories: (cats.data ?? []).map(fromCategoryRow),
      transactions: (txs.data ?? []).map(fromTxRow),
      budgets: (bds.data ?? []).map(fromBudgetRow),
    };
  }

  async upsertCategory(c: Category) {
    const { error } = await sb()
      .from("categories")
      .upsert(toCategoryRow(c), { onConflict: "id" });
    if (error) throw error;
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
    if (error) throw error;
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
    if (error) throw error;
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
    ]);
  }
}
