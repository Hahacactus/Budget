import { createClient } from "@/lib/supabase/client";
import {
  fromAccountRow,
  fromTxRow,
  fromCategoryRow,
  fromVendorRow,
  fromPortfolioRow,
  type AccountRow,
  type TxRow,
  type CategoryRow,
  type VendorRow,
  type PortfolioRow,
} from "@/lib/storage/supabase-mappers";
import type {
  Account,
  Category,
  Transaction,
  Vendor,
  Portfolio,
} from "@/lib/types";

// Vista COMBINATA: legge i dati che gli ALTRI membri hanno condiviso col gruppo,
// tramite le funzioni SQL fv_group_* (che applicano le regole di sharing).
// Solo lettura. I dati arrivano nella forma DB (snake_case) → riuso i mapper.

export interface SharedAccount {
  account: Account;
  ownerUid: string;
  ownerLabel: string;
}
export interface SharedTx {
  tx: Transaction;
  ownerUid: string;
  ownerLabel: string;
}
export interface SharedPortfolio {
  portfolio: Portfolio;
  ownerUid: string;
  ownerLabel: string;
}
export interface GroupSharedData {
  accounts: SharedAccount[];
  transactions: SharedTx[];
  categories: Category[];
  vendors: Vendor[];
  portfolios: SharedPortfolio[];
}

/** Riga restituita dalle fv_group_* per le tabelle dati: la shape della
 *  tabella (riusiamo i tipi riga dei mapper) + la colonna user_id del
 *  proprietario, che qui serve per l'etichetta. */
type Owned<T> = T & { user_id: string };

interface MemberRow {
  user_id: string;
  email: string;
}

async function rpcRows<T>(fn: string, groupId: string): Promise<T[]> {
  const { data, error } = await createClient().rpc(fn, { p_group_id: groupId });
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export async function fetchGroupSharedData(groupId: string): Promise<GroupSharedData> {
  const [members, accRows, txRows, catRows, venRows, pfRows] = await Promise.all([
    rpcRows<MemberRow>("fv_group_members", groupId),
    rpcRows<Owned<AccountRow>>("fv_group_accounts", groupId),
    rpcRows<Owned<TxRow>>("fv_group_transactions", groupId),
    rpcRows<CategoryRow>("fv_group_categories", groupId),
    rpcRows<VendorRow>("fv_group_vendors", groupId),
    rpcRows<Owned<PortfolioRow>>("fv_group_portfolios", groupId),
  ]);

  const ownerByUid = new Map<string, string>();
  for (const m of members) ownerByUid.set(m.user_id, m.email);
  const label = (uid: string) => ownerByUid.get(uid) ?? uid;

  return {
    accounts: accRows.map((r) => ({
      account: fromAccountRow(r),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
    transactions: txRows.map((r) => ({
      tx: fromTxRow(r),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
    categories: catRows.map(fromCategoryRow),
    vendors: venRows.map(fromVendorRow),
    portfolios: pfRows.map((r) => ({
      portfolio: fromPortfolioRow(r),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
  };
}
