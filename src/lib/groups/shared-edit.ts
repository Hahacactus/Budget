import { createClient } from "@/lib/supabase/client";
import { fromCategoryRow, type CategoryRow } from "@/lib/storage/supabase-mappers";
import { encryptText } from "@/lib/crypto";
import type { Category } from "@/lib/types";

// Modifica dei dati CONDIVISI (permesso 'edit'): tutto passa dalle funzioni SQL
// fv_group_* che verificano il permesso nel DB. Vedi supabase_groups.sql (T4).
//
// ⚠️ IL PERMESSO LO CONTROLLA IL SERVER, IL CONTENUTO LO CIFRA IL CLIENT.
// Sono due responsabilità diverse e vanno tenute separate: la funzione SQL sa
// CHI può scrivere su quel conto, ma non deve poter leggere COSA. Per un pezzo
// l'importo partiva da qui come numero e la nota come testo, e finivano in
// chiaro nel database — l'unica strada rimasta perché un dato personale
// arrivasse leggibile sul server, per giunta creando l'unica riga in chiaro in
// mezzo a righe cifrate.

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

/** Categorie del proprietario di un conto (per categorizzare i movimenti aggiunti).
 *
 *  ⚠️ I nomi arrivano CIFRATI con la chiave personale del proprietario, che non
 *  ci verrà mai data: il dizionario di gruppo (`group_labels`) è l'unico modo
 *  di sapere come si chiama una categoria altrui. Senza `labels` l'elenco
 *  mostra involucri al posto dei nomi — è la stessa ragione per cui il
 *  dizionario esiste, e questo percorso se n'era dimenticato. */
export async function listAccountCategories(
  groupId: string,
  accountId: string,
  labels?: Map<string, string>
): Promise<Category[]> {
  const { data, error } = await sb().rpc("fv_group_account_categories", {
    p_group_id: groupId,
    p_account_id: accountId,
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as CategoryRow[]).map((r) => {
    const c = fromCategoryRow(r);
    const name = labels?.get(`category:${c.id}`);
    return name ? { ...c, name } : c;
  });
}

/** Aggiunge un movimento in un conto condiviso (permesso edit).
 *
 *  `accountKey` è la chiave di QUEL conto, arrivata via `group_account_keys` e
 *  già aperta dal portachiavi di gruppo. Senza, non si scrive: meglio un errore
 *  che l'utente vede subito che una riga in chiaro sul server. */
export async function addSharedTransaction(
  groupId: string,
  input: {
    accountId: string;
    kind: "income" | "expense";
    amount: number;
    date: string;
    categoryId?: string | null;
    notes?: string | null;
  },
  accountKey: CryptoKey | undefined
): Promise<string> {
  if (!accountKey) {
    // Succede quando il proprietario non ha ancora depositato la chiave del
    // conto: la stessa attesa che la vista condivisa già racconta.
    throw new Error("sharing.keyPending");
  }
  const notes = input.notes?.trim() ? input.notes : null;
  const { data, error } = await sb().rpc("fv_group_add_transaction", {
    p_group_id: groupId,
    p_account_id: input.accountId,
    p_kind: input.kind,
    // L'importo non passa da `Number`: `String(...)` e via, come ovunque.
    // Arrotondarlo qui sarebbe una perdita di denaro silenziosa.
    p_amount: await encryptText(String(input.amount), accountKey),
    p_date: input.date,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: null,
    p_notes: notes ? await encryptText(notes, accountKey) : null,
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
