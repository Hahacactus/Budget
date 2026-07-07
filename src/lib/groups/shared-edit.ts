import { createClient } from "@/lib/supabase/client";
import { fromCategoryRow } from "@/lib/storage/supabase-mappers";
import type { Category } from "@/lib/types";

// Modifica dei dati CONDIVISI (permesso 'edit'): tutto passa dalle funzioni SQL
// fv_group_* che verificano il permesso nel DB. Vedi supabase_groups.sql (T4).

function sb() {
  return createClient();
}

/** Id dei conti condivisi che posso modificare. */
export async function listEditableAccountIds(groupId: string): Promise<string[]> {
  const { data, error } = await sb().rpc("fv_group_editable_account_ids", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: string | Record<string, unknown>) =>
    typeof r === "string" ? r : (Object.values(r)[0] as string)
  );
}

/** Categorie del proprietario di un conto (per categorizzare i movimenti aggiunti). */
export async function listAccountCategories(
  groupId: string,
  accountId: string
): Promise<Category[]> {
  const { data, error } = await sb().rpc("fv_group_account_categories", {
    p_group_id: groupId,
    p_account_id: accountId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map(fromCategoryRow);
}

/** Aggiunge un movimento in un conto condiviso (permesso edit). */
export async function addSharedTransaction(
  groupId: string,
  input: {
    accountId: string;
    kind: "income" | "expense";
    amount: number;
    date: string;
    categoryId?: string | null;
    notes?: string | null;
  }
): Promise<string> {
  const { data, error } = await sb().rpc("fv_group_add_transaction", {
    p_group_id: groupId,
    p_account_id: input.accountId,
    p_kind: input.kind,
    p_amount: input.amount,
    p_date: input.date,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: null,
    p_notes: input.notes ?? null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** Elimina un movimento condiviso (permesso edit). */
export async function deleteSharedTransaction(
  groupId: string,
  txId: string
): Promise<void> {
  const { error } = await sb().rpc("fv_group_delete_transaction", {
    p_group_id: groupId,
    p_tx_id: txId,
  });
  if (error) throw new Error(error.message);
}
