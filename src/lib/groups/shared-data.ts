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
import { decryptRow, looksEncrypted, type EncryptedTable } from "@/lib/storage/crypto-rows";
import { sharedDisplayName } from "./shared-names";
import { t } from "@/lib/i18n/dictionaries";
import { buildGroupKeyRing, GroupKeyPendingError } from "./group-crypto";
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
  /** Le chiavi dei conti condivisi, già aperte.
   *
   *  ⚠️ Servono a SCRIVERE: un membro che aggiunge un movimento in un conto
   *  altrui deve cifrarlo con la chiave di QUEL conto, sennò manda l'importo
   *  in chiaro al server. Escono da qui invece di essere ricostruite perché il
   *  portachiavi è già stato aperto due righe fa: rifarlo costerebbe due
   *  chiamate di rete a ogni movimento aggiunto. */
  accountKeys: Map<string, CryptoKey>;
  /** Il dizionario dei nomi condivisi (`categoria:<id>` → nome). Serve anche
   *  ai form: le categorie del proprietario arrivano col nome cifrato. */
  labels: Map<string, string>;
  /** La chiave di gruppo: chiude i nomi delle categorie e dei fornitori che
   *  creo nei dati di un altro membro (`fv_group_create_*`), che fino alla sua
   *  prossima apertura dell'app esistono solo nel dizionario. */
  groupKey: CryptoKey | null;
}

/** Riga restituita dalle fv_group_* per le tabelle dati: la shape della
 *  tabella (riusiamo i tipi riga dei mapper) + la colonna user_id del
 *  proprietario, che qui serve per l'etichetta. */
type Owned<T> = T & { user_id: string };

interface MemberRow {
  user_id: string;
  email: string;
}

/** Solo il nome: la foto qui non serve e sarebbe un blocco cifrato per riga. */
interface ProfileRow {
  user_id: string;
  username: string | null;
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

/** Come si chiama una cosa di cui non conosciamo ancora il nome. Una voce per
 *  tipo: dire «Categoria condivisa» invece di «Elemento» permette almeno di
 *  capire cosa si sta guardando. */
const SEGNAPOSTO = {
  category: "shared.unnamedCategory",
  vendor: "shared.unnamedVendor",
  account: "shared.unnamedAccount",
  portfolio: "shared.unnamedPortfolio",
  asset: "shared.unnamedAsset",
} as const;

export async function fetchGroupSharedData(groupId: string): Promise<GroupSharedData> {
  const [
    members,
    profiles,
    accRows,
    txRows,
    catRows,
    venRows,
    pfRows,
    itxRows,
    assetRows,
  ] = await Promise.all([
      rpcRows<MemberRow>("fv_group_members", groupId),
      rpcRows<ProfileRow>("fv_group_profiles", groupId),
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

  // ⚠️ Qui esce l'etichetta GIA' PRONTA da mostrare, non il dato grezzo: il
  // nome scelto se c'e', altrimenti la parte dell'email prima della chiocciola.
  // Prima il taglio della chiocciola lo faceva chi disegnava, e bastava
  // dimenticarlo in un punto per far comparire l'email intera di qualcuno in
  // una schermata a caso.
  const nomeByUid = new Map<string, string | null>();
  for (const p of profiles) nomeByUid.set(p.user_id, p.username);
  const ownerByUid = new Map<string, string>();
  for (const m of members) {
    ownerByUid.set(m.user_id, nomeByUid.get(m.user_id) || m.email.split("@")[0]!);
  }
  const label = (uid: string) => ownerByUid.get(uid) ?? uid;

  // --- Decifratura ------------------------------------------------------------
  // Le righe che arrivano qui appartengono ad ALTRI membri: sono cifrate con la
  // chiave del loro conto, e senza il portachiavi di gruppo `Number()` su un
  // involucro dava NaN in tutta l'interfaccia. Vedi group-crypto.ts.
  const ring = await buildGroupKeyRing(groupId);
  const labels = ring?.labels ?? new Map<string, string>();

  // ⚠️ Senza portachiavi le righe uscirebbero cifrate e l'app mostrerebbe NaN
  // al posto degli importi. Se sono davvero cifrate ci si ferma con un errore
  // che dice cosa manca: la chiave di gruppo arriva quando l'altro membro apre
  // l'app, e non c'è niente che questo dispositivo possa fare per accelerarlo.
  if (!ring && (looksEncrypted("transactions", txRows) || looksEncrypted("accounts", accRows))) {
    throw new GroupKeyPendingError();
  }

  // Senza portachiavi si va avanti con le righe così come sono: un gruppo mai
  // cifrato le ha ancora in chiaro e deve continuare a funzionare.
  // Conti per cui il proprietario non ha ancora depositato la chiave: le loro
  // righe non si possono aprire, e restituirle così com'erano significava
  // `Number(involucro)` → NaN in mezzo ai totali di casa.
  let pending = false;
  const byEntity = async <T extends object>(
    table: EncryptedTable,
    rows: T[],
    entityOf: (r: T) => string | null | undefined
  ): Promise<T[]> => {
    if (!ring) return rows;
    return Promise.all(
      rows.map(async (r) => {
        const key = ring.accountKeys.get(entityOf(r) ?? "");
        if (key) return decryptRow(table, r, key);
        // ⚠️ Senza chiave la riga NON passa per buona. Un importo cifrato
        // mostrato com'è diventa NaN, e un NaN in un totale non si nota:
        // sparisce dentro una somma sbagliata. Meglio fermarsi e dire che
        // manca la chiave di quel conto.
        if (looksEncrypted(table, [r])) pending = true;
        return r;
      })
    );
  };

  const accDec = await byEntity("accounts", accRows, (r) => r.id);
  const txDec = await byEntity("transactions", txRows, (r) => r.account_id);
  const pfDec = await byEntity("investment_portfolios", pfRows, (r) => r.id);
  const itxDec = await byEntity("investment_transactions", itxRows, (r) => r.portfolio_id ?? null);

  // Se anche una sola riga è rimasta chiusa, si dice — invece di consegnare
  // all'interfaccia un insieme di dati con dei buchi dentro.
  if (pending) throw new GroupKeyPendingError();

  /** Il nome dal dizionario di gruppo. Le entità altrui hanno il nome cifrato
   *  con la chiave PERSONALE del proprietario, che non ci verrà mai data: il
   *  dizionario è l'unico modo di sapere come si chiama una categoria.
   *
   *  🔴 **Se l'etichetta manca NON si consegna il nome grezzo**, perché il
   *  nome grezzo è un involucro: `\u0001fvenc1:b3mMiOFBjOi…` stampato in mezzo
   *  ai Report al posto di «Spesa alimentare» (successo il 19 agosto). Il
   *  dizionario può essere indietro per un motivo legittimo — le etichette le
   *  pubblica il dispositivo del PROPRIETARIO, e lui potrebbe non aprire l'app
   *  da giorni — quindi questo caso va previsto, non considerato impossibile.
   *  Si mostra cosa la riga È, e il nome arriva da sé quando l'altro pubblica.
   *  ⚠️ La guardia sta QUI e non nelle schermate: i nomi condivisi passano
   *  tutti da questa funzione, mentre i posti che li disegnano sono decine e
   *  ne basta uno dimenticato. */
  const named = <T extends { id: string; name: string }>(
    kind: keyof typeof SEGNAPOSTO,
    e: T
  ): T => {
    const nome = sharedDisplayName(e.name, labels.get(`${kind}:${e.id}`));
    return nome === null ? { ...e, name: t(SEGNAPOSTO[kind]) } : { ...e, name: nome };
  };

  return {
    accounts: accDec.map((r) => ({
      account: named("account", fromAccountRow(r)),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
    transactions: txDec.map((r) => ({
      tx: fromTxRow(r),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
    categories: catRows.map((r) => named("category", fromCategoryRow(r))),
    vendors: venRows.map((r) => named("vendor", fromVendorRow(r))),
    portfolios: pfDec.map((r) => ({
      portfolio: named("portfolio", fromPortfolioRow(r)),
      ownerUid: r.user_id,
      ownerLabel: label(r.user_id),
    })),
    investmentTransactions: itxDec.map((r) => ({
      tx: fromInvestmentTxRow(r),
      ownerUid: r.user_id,
    })),
    investmentAssets: assetRows.map((r) => named("asset", fromAssetRow(r))),
    memberLabelByUid: ownerByUid,
    accountKeys: ring?.accountKeys ?? new Map<string, CryptoKey>(),
    labels,
    groupKey: ring?.groupKey ?? null,
  };
}
