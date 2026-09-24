import { v4 as uuid } from "uuid";
import { createClient } from "@/lib/supabase/client";

// Gestione delle CONDIVISIONI (cosa un membro condivide col gruppo). Le RLS
// consentono a ciascuno di gestire SOLO le proprie condivisioni
// (owner_user_id = auth.uid(), default della colonna). Vedi supabase_groups.sql.

export interface AccountShare {
  id: string;
  accountId: string;
  permission: "view" | "edit";
  excludedCategoryIds: string[];
  /** Fornitori nascosti: come per le categorie, spariscono anche i loro
   *  movimenti. */
  excludedVendorIds: string[];
}
export interface PortfolioShare {
  id: string;
  portfolioId: string;
  permission: "view" | "edit";
}

function sb() {
  return createClient();
}

/** Riga di group_shares (scope account, con exclusions annidate). */
interface AccountShareRow {
  id: string;
  account_id: string;
  permission: "view" | "edit";
  group_share_category_exclusions?: { category_id: string }[] | null;
  group_share_vendor_exclusions?: { vendor_id: string }[] | null;
}

/** Riga di group_shares (scope portfolio). */
interface PortfolioShareRow {
  id: string;
  portfolio_id: string;
  permission: "view" | "edit";
}

/** Le mie condivisioni di CONTI nel gruppo (con categorie escluse). */
export async function listMyAccountShares(groupId: string): Promise<AccountShare[]> {
  const { data, error } = await sb()
    .from("group_shares")
    .select(
      "id, account_id, permission, group_share_category_exclusions(category_id), group_share_vendor_exclusions(vendor_id)"
    )
    .eq("group_id", groupId)
    .eq("scope", "account");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: AccountShareRow) => ({
    id: r.id,
    accountId: r.account_id,
    permission: r.permission,
    excludedCategoryIds: (r.group_share_category_exclusions ?? []).map(
      (e) => e.category_id
    ),
    excludedVendorIds: (r.group_share_vendor_exclusions ?? []).map((e) => e.vendor_id),
  }));
}

/** Condivido un conto col gruppo. Ritorna l'id della condivisione. */
export async function shareAccount(
  groupId: string,
  accountId: string,
  permission: "view" | "edit" = "view"
): Promise<string> {
  const id = uuid();
  const { error } = await sb().from("group_shares").insert({
    id,
    group_id: groupId,
    scope: "account",
    account_id: accountId,
    permission,
    // owner_user_id = default auth.uid()
  });
  if (error) throw new Error(error.message);
  return id;
}

/** Smetto di condividere un conto. */
export async function unshareAccount(shareId: string): Promise<void> {
  const { error } = await sb().from("group_shares").delete().eq("id", shareId);
  if (error) throw new Error(error.message);
}

/** Cambio il permesso di una condivisione (view/edit). */
export async function setSharePermission(
  shareId: string,
  permission: "view" | "edit"
): Promise<void> {
  const { error } = await sb()
    .from("group_shares")
    .update({ permission, updated_at: new Date().toISOString() })
    .eq("id", shareId);
  if (error) throw new Error(error.message);
}

/** Imposto le categorie o i fornitori ESCLUSI di una condivisione
 *  (sostituisce gli esistenti). */
export async function setShareExclusions(
  shareId: string,
  ids: string[],
  what: "category" | "vendor" = "category"
): Promise<void> {
  const client = sb();
  const table =
    what === "vendor" ? "group_share_vendor_exclusions" : "group_share_category_exclusions";
  const column = what === "vendor" ? "vendor_id" : "category_id";
  const { error: delErr } = await client.from(table).delete().eq("share_id", shareId);
  if (delErr) throw new Error(delErr.message);
  if (ids.length) {
    const { error } = await client
      .from(table)
      .insert(ids.map((id) => ({ share_id: shareId, [column]: id })));
    if (error) throw new Error(error.message);
  }
}

/** Le mie condivisioni di PORTAFOGLI nel gruppo. */
export async function listMyPortfolioShares(
  groupId: string
): Promise<PortfolioShare[]> {
  const { data, error } = await sb()
    .from("group_shares")
    .select("id, portfolio_id, permission")
    .eq("group_id", groupId)
    .eq("scope", "portfolio");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: PortfolioShareRow) => ({
    id: r.id,
    portfolioId: r.portfolio_id,
    permission: r.permission,
  }));
}

/** Condivido un portafoglio col gruppo. Ritorna l'id della condivisione. */
export async function sharePortfolio(
  groupId: string,
  portfolioId: string,
  permission: "view" | "edit" = "view"
): Promise<string> {
  const id = uuid();
  const { error } = await sb().from("group_shares").insert({
    id,
    group_id: groupId,
    scope: "portfolio",
    portfolio_id: portfolioId,
    permission,
  });
  if (error) throw new Error(error.message);
  return id;
}
