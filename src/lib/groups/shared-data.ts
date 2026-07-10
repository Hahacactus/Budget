import { createClient } from "@/lib/supabase/client";
import {
  fromAccountRow,
  fromTxRow,
  fromCategoryRow,
  fromVendorRow,
  fromPortfolioRow,
  fromAssetRow,
  fromInvestmentTxRow,
  type AccountRow,
  type TxRow,
  type CategoryRow,
  type VendorRow,
  type PortfolioRow,
  type AssetRow,
  type InvestmentTxRow,
} from "@/lib/storage/supabase-mappers";
import type {
  Account,
  Category,
  InvestmentAsset,
  InvestmentTransaction,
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
  /** Operazioni e asset dei portafogli condivisi (per posizioni/P&L read-only). */
  investmentTransactions: Array<{ tx: InvestmentTransaction; ownerUid: string }>;
  investmentAssets: InvestmentAsset[];
  /** Membri del gruppo (uid → email) per le etichette proprietario. */
  memberLabelByUid: Map<string, string>;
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

// PostgREST cappa OGNI risposta (RPC incluse) a db-max-rows=1000: senza
// paginazione i movimenti condivisi oltre i primi 1000 sparivano in silenzio
// (stesso limite già risolto per i propri in SupabaseRepository.load()).
// Pagine da 1000 con ordinamento stabile (date desc, id) e cap client 10k.
const PAGE = 1000;
const MAX_ROWS = 10_000;

async function rpcRowsPaginated<T>(
  fn: string,
  groupId: string,
  orderCol: string
): Promise<T[]> {
  const sb = createClient();
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await sb
      .rpc(fn, { p_group_id: groupId })
      .order(orderCol, { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) break; // pagina corta = fine dati
  }
  return out;
}

export async function fetchGroupSharedData(groupId: string): Promise<GroupSharedData> {
  const [members, accRows, txRows, catRows, venRows, pfRows, itxRows, assetRows] =
    await Promise.all([
      rpcRows<MemberRow>("fv_group_members", groupId),
      rpcRows<Owned<AccountRow>>("fv_group_accounts", groupId),
      rpcRowsPaginated<Owned<TxRow>>("fv_group_transactions", groupId, "date"),
      rpcRows<CategoryRow>("fv_group_categories", groupId),
      rpcRows<VendorRow>("fv_group_vendors", groupId),
      rpcRows<Owned<PortfolioRow>>("fv_group_portfolios", groupId),
      rpcRowsPaginated<Owned<InvestmentTxRow>>(
        "fv_group_investment_transactions",
        groupId,
        "date"
      ),
      rpcRows<AssetRow>("fv_group_assets", groupId),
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
    investmentTransactions: itxRows.map((r) => ({
      tx: fromInvestmentTxRow(r),
      ownerUid: r.user_id,
    })),
    investmentAssets: assetRows.map(fromAssetRow),
    memberLabelByUid: ownerByUid,
  };
}
