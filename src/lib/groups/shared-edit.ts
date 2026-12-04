import { createClient } from "@/lib/supabase/client";
import {
  fromCategoryRow,
  fromVendorRow,
  fromRecurringRuleRow,
  type CategoryRow,
  type VendorRow,
  type RecurringRuleRow,
} from "@/lib/storage/supabase-mappers";
import { namedForPicking } from "./shared-names";
import { decryptRow } from "@/lib/storage/crypto-rows";
import { encryptText } from "@/lib/crypto";
import { UNKNOWN_VENDOR_NAME } from "@/lib/seed";
import { t } from "@/lib/i18n/dictionaries";
import type { Category, RecurringRule, Transaction, Vendor } from "@/lib/types";

// Modifica dei dati CONDIVISI (permesso 'edit'): tutto passa dalle funzioni SQL
// fv_group_* che verificano il permesso nel DB. Vedi supabase_groups.sql (T4) e
// supabase_group_edit_parity.sql.
//
// ⚠️ IL PERMESSO LO CONTROLLA IL SERVER, IL CONTENUTO LO CIFRA IL CLIENT.
// Sono due responsabilità diverse e vanno tenute separate: la funzione SQL sa
// CHI può scrivere su quel conto, ma non deve poter leggere COSA. Per un pezzo
// l'importo partiva da qui come numero e la nota come testo, e finivano in
// chiaro nel database — l'unica strada rimasta perché un dato personale
// arrivasse leggibile sul server, per giunta creando l'unica riga in chiaro in
// mezzo a righe cifrate.
//
// 🔴 **Importo, nota e nome del fornitore vanno cifrati con la chiave del
// CONTO**, non con la propria personale: è quella che il proprietario userà per
// riaprire la riga. Una riga scritta con la chiave sbagliata non la riapre più
// nessuno, nemmeno lui.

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

/** Quello che si può scegliere su un conto altrui: le sue categorie e i suoi
 *  fornitori, col nome, più quanti non ne hanno ancora uno.
 *
 *  ⚠️ I nomi arrivano CIFRATI con la chiave personale del proprietario, che non
 *  ci verrà mai data: il dizionario di gruppo (`group_labels`) è l'unico modo
 *  di sapere come si chiama una categoria o un fornitore altrui.
 *  🔴 Chi non ha etichetta NON si elenca: il suo nome è un involucro, e il 22
 *  settembre il modulo ne mostrava 14 su 23, cifrate in mezzo a quelle vere.
 *  Nemmeno col segnaposto: una lista di «Categoria condivisa» tutte uguali non
 *  si può scegliere. Le etichette le pubblica il dispositivo del proprietario
 *  all'avvio, e da lì compaiono da sole. */
export interface AccountPickables {
  categories: Category[];
  vendors: Vendor[];
  /** Quante categorie e fornitori aspettano ancora un nome dal proprietario. */
  unnamed: number;
}

export async function listAccountPickables(
  groupId: string,
  accountId: string,
  labels: Map<string, string>
): Promise<AccountPickables> {
  const [cats, vends] = await Promise.all([
    sb().rpc("fv_group_account_categories", {
      p_group_id: groupId,
      p_account_id: accountId,
    }),
    sb().rpc("fv_group_account_vendors", {
      p_group_id: groupId,
      p_account_id: accountId,
    }),
  ]);
  if (cats.error) throw new Error(cats.error.message);
  if (vends.error) throw new Error(vends.error.message);
  const c = namedForPicking(
    "category",
    ((cats.data ?? []) as CategoryRow[]).map(fromCategoryRow),
    labels
  );
  // Il fornitore di sistema si chiama sempre «Sconosciuto» (non si rinomina):
  // il suo nome si conosce senza aspettare il dizionario, ed è quello che un
  // movimento prende quando non ne sceglie un altro.
  const v = namedForPicking(
    "vendor",
    ((vends.data ?? []) as VendorRow[])
      .map(fromVendorRow)
      .map((x) => (x.isSystem ? { ...x, name: UNKNOWN_VENDOR_NAME } : x)),
    labels
  );
  return { categories: c.named, vendors: v.named, unnamed: c.unnamed + v.unnamed };
}

/** Quello che serve a scrivere una riga sul conto di un altro: la chiave di
 *  quel conto. Senza, non si scrive: meglio un errore che l'utente vede subito
 *  che una riga in chiaro sul server. */
function needKey(accountKey: CryptoKey | undefined): CryptoKey {
  if (!accountKey) {
    // Succede quando il proprietario non ha ancora depositato la chiave del
    // conto: la stessa attesa che la vista condivisa già racconta. Tradotta
    // qui: il messaggio finisce così com'è nel toast di errore.
    throw new Error(t("sharing.keyPending"));
  }
  return accountKey;
}

/** I campi di un movimento che viaggiano cifrati. */
async function encTx(
  key: CryptoKey,
  input: { amount: number; notes?: string | null; vendor?: string | null }
) {
  const notes = input.notes?.trim() ? input.notes : null;
  const vendor = input.vendor?.trim() ? input.vendor : null;
  return {
    // L'importo non passa da `Number`: `String(...)` e via, come ovunque.
    // Arrotondarlo qui sarebbe una perdita di denaro silenziosa.
    p_amount: await encryptText(String(input.amount), key),
    p_notes: notes ? await encryptText(notes, key) : null,
    p_vendor: vendor ? await encryptText(vendor, key) : null,
  };
}

/** I campi di un movimento esistente, pronti per essere riscritti: la base di
 *  ogni modifica (spunta, modifica in blocco) su una riga altrui. */
export function sharedTxInputOf(tx: Transaction): SharedTxInput {
  return {
    accountId: tx.accountId,
    kind: tx.kind,
    amount: tx.amount,
    date: tx.date,
    categoryId: tx.categoryId,
    vendorId: tx.vendorId,
    vendor: tx.vendor,
    notes: tx.notes ?? null,
    checked: tx.checked,
  };
}

export interface SharedTxInput {
  accountId: string;
  kind: "income" | "expense";
  amount: number;
  date: string;
  categoryId?: string | null;
  vendorId?: string | null;
  /** Nome del fornitore, denormalizzato come sui movimenti propri. */
  vendor?: string | null;
  notes?: string | null;
  checked?: boolean;
  planned?: boolean;
  /** Id della regola, quando la riga è l'occorrenza di un ricorrente. */
  seriesId?: string | null;
}

/** Aggiunge un movimento in un conto condiviso (permesso edit).
 *
 *  Torna `null` quando l'occorrenza di un ricorrente esisteva già: ora che a
 *  generarla può essere il telefono di chiunque abbia il permesso, due app
 *  possono arrivarci insieme. */
export async function addSharedTransaction(
  groupId: string,
  input: SharedTxInput,
  accountKey: CryptoKey | undefined
): Promise<string | null> {
  const key = needKey(accountKey);
  const { data, error } = await sb().rpc("fv_group_add_transaction", {
    p_group_id: groupId,
    p_account_id: input.accountId,
    p_kind: input.kind,
    p_date: input.date,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: input.vendorId ?? null,
    p_checked: input.checked ?? false,
    p_planned: input.planned ?? false,
    p_series_id: input.seriesId ?? null,
    ...(await encTx(key, input)),
  });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

/** Modifica un movimento in un conto condiviso (permesso edit).
 *
 *  ⚠️ Spostandolo su un altro conto del proprietario, i campi vanno cifrati con
 *  la chiave del conto di DESTINAZIONE: la riga si apre con quella. */
export async function updateSharedTransaction(
  groupId: string,
  txId: string,
  input: SharedTxInput,
  accountKey: CryptoKey | undefined
): Promise<void> {
  const key = needKey(accountKey);
  const { error } = await sb().rpc("fv_group_update_transaction", {
    p_group_id: groupId,
    p_tx_id: txId,
    p_account_id: input.accountId,
    p_kind: input.kind,
    p_date: input.date,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: input.vendorId ?? null,
    p_checked: input.checked ?? null,
    ...(await encTx(key, input)),
  });
  if (error) throw new Error(error.message);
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

// -----------------------------------------------------------------------------
// Creare al volo una categoria o un fornitore nei dati del proprietario
// -----------------------------------------------------------------------------
// 🔴 Il nome NON si può chiudere con la chiave del proprietario: non ce l'ha
// nessun altro, ed è il senso della cifratura end-to-end. Quindi la riga nasce
// senza nome nei suoi dati e il nome va nel dizionario di gruppo, cifrato con
// la chiave di GRUPPO: il gruppo lo legge subito, e il telefono del
// proprietario lo «adotta» alla prima apertura (`adoptPendingNames`).

export async function createSharedCategory(
  groupId: string,
  accountId: string,
  input: {
    id: string;
    name: string;
    kind: "income" | "expense";
    parentId?: string | null;
    color?: string | null;
    icon?: string | null;
  },
  groupKey: CryptoKey
): Promise<void> {
  const { error } = await sb().rpc("fv_group_create_category", {
    p_group_id: groupId,
    p_account_id: accountId,
    p_id: input.id,
    p_kind: input.kind,
    p_name_enc: await encryptText(input.name, groupKey),
    p_parent_id: input.parentId ?? null,
    p_color: input.color ?? null,
    p_icon: input.icon ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function createSharedVendor(
  groupId: string,
  accountId: string,
  input: { id: string; name: string; color?: string | null; icon?: string | null },
  groupKey: CryptoKey
): Promise<void> {
  const { error } = await sb().rpc("fv_group_create_vendor", {
    p_group_id: groupId,
    p_account_id: accountId,
    p_id: input.id,
    p_name_enc: await encryptText(input.name, groupKey),
    p_color: input.color ?? null,
    p_icon: input.icon ?? null,
  });
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Ricorrenti sui conti condivisi
// -----------------------------------------------------------------------------
// La regola vive nei dati del proprietario, cifrata con la chiave del conto. Le
// occorrenze le genera il telefono di CHIUNQUE possa modificare quel conto: un
// abbonamento non deve aspettare che il proprietario apra l'app.

/** Le regole dei conti condivisi, già decifrate con le chiavi dei conti.
 *  Le regole di un conto di cui non ho la chiave si saltano: senza chiave
 *  l'importo resterebbe un involucro, e `Number()` su un involucro è NaN. */
export async function listSharedRules(
  groupId: string,
  accountKeys: Map<string, CryptoKey>
): Promise<Array<{ rule: RecurringRule; ownerUid: string }>> {
  const { data, error } = await sb().rpc("fv_group_recurring_rules", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  const out: Array<{ rule: RecurringRule; ownerUid: string }> = [];
  for (const r of (data ?? []) as Array<RecurringRuleRow & { user_id: string }>) {
    const key = accountKeys.get(r.account_id);
    if (!key) continue;
    try {
      out.push({
        rule: fromRecurringRuleRow(await decryptRow("recurring_rules", r, key)),
        ownerUid: r.user_id,
      });
    } catch {
      // Regola di una chiave precedente: si salta, come per le etichette.
    }
  }
  return out;
}

export interface SharedRuleInput {
  accountId: string;
  kind: "income" | "expense";
  amount: number;
  frequency: RecurringRule["frequency"];
  startDate: string;
  endDate?: string | null;
  categoryId?: string | null;
  vendorId?: string | null;
  vendor?: string | null;
  notes?: string | null;
}

async function encRule(key: CryptoKey, input: SharedRuleInput) {
  return {
    p_amount: await encryptText(String(input.amount), key),
    p_notes: input.notes?.trim() ? await encryptText(input.notes, key) : null,
    p_vendor: input.vendor?.trim() ? await encryptText(input.vendor, key) : null,
  };
}

export async function addSharedRule(
  groupId: string,
  id: string,
  input: SharedRuleInput,
  accountKey: CryptoKey | undefined
): Promise<void> {
  const key = needKey(accountKey);
  const { error } = await sb().rpc("fv_group_add_recurring_rule", {
    p_group_id: groupId,
    p_account_id: input.accountId,
    p_id: id,
    p_kind: input.kind,
    p_frequency: input.frequency,
    p_start_date: input.startDate,
    p_end_date: input.endDate ?? null,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: input.vendorId ?? null,
    ...(await encRule(key, input)),
  });
  if (error) throw new Error(error.message);
}

export async function updateSharedRule(
  groupId: string,
  ruleId: string,
  input: SharedRuleInput & { active?: boolean },
  accountKey: CryptoKey | undefined
): Promise<void> {
  const key = needKey(accountKey);
  const { error } = await sb().rpc("fv_group_update_recurring_rule", {
    p_group_id: groupId,
    p_rule_id: ruleId,
    p_kind: input.kind,
    p_frequency: input.frequency,
    p_start_date: input.startDate,
    p_end_date: input.endDate ?? null,
    p_category_id: input.categoryId ?? null,
    p_vendor_id: input.vendorId ?? null,
    p_active: input.active ?? null,
    ...(await encRule(key, input)),
  });
  if (error) throw new Error(error.message);
}

/** Segna sulla regola di un altro membro le date da non ricreare (occorrenze
 *  eliminate o spostate). Cifrate con la chiave del conto, come sulle mie. */
export async function skipSharedRuleDates(
  groupId: string,
  rule: RecurringRule,
  accountKey: CryptoKey | undefined
): Promise<void> {
  const key = needKey(accountKey);
  const { error } = await sb().rpc("fv_group_skip_recurring_dates", {
    p_group_id: groupId,
    p_rule_id: rule.id,
    p_skipped_dates: await encryptText((rule.skippedDates ?? []).join(","), key),
  });
  if (error) throw new Error(error.message);
}

export async function deleteSharedRule(groupId: string, ruleId: string): Promise<void> {
  const { error } = await sb().rpc("fv_group_delete_recurring_rule", {
    p_group_id: groupId,
    p_rule_id: ruleId,
  });
  if (error) throw new Error(error.message);
}
