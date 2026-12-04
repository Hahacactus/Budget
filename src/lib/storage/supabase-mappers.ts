import type {
  Account,
  BudgetEntry,
  Category,
  InvestmentAsset,
  InvestmentSide,
  InvestmentTransaction,
  Portfolio,
  RecurringRule,
  ScanMemory,
  Transaction,
  TransactionKind,
  Vendor,
} from "../types";
import type { RecurrenceFrequency } from "../recurrence";
import { RECEIPT_MARKER } from "./receipt-images";

// =============================================================================
// Tipi RIGA (contratto di lettura da PostgREST).
// =============================================================================
// I campi assegnati DIRETTAMENTE nei mapper sono fidati (NOT NULL nello schema)
// e tipizzati come l'entità; quelli difesi con `??`/`Number()` sono dichiarati
// laschi (colonne additive di migrazioni successive, numerici che PostgREST
// può restituire come stringa). Così un typo sul nome colonna è un errore di
// compilazione, senza cambiare di una virgola il comportamento runtime.
// =============================================================================

export interface AccountRow {
  id: string;
  name: string;
  color: string;
  initial_balance?: number | string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface CategoryRow {
  id: string;
  name: string;
  kind: TransactionKind;
  parent_id?: string | null;
  color?: string | null;
  icon?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface VendorRow {
  id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
  notes?: string | null;
  is_system?: boolean | null;
  created_at: string;
  updated_at?: string | null;
}

export interface TxRow {
  id: string;
  date: string;
  kind: TransactionKind;
  account_id?: string | null;
  category_id: string | null;
  vendor_id?: string | null;
  vendor?: string | null;
  amount: number | string;
  notes?: string | null;
  checked: boolean;
  receipt_image?: string | null;
  planned?: boolean | null;
  series_id?: string | null;
  investment_tx_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface BudgetRow {
  id: string;
  month_key: string;
  period?: string | null;
  account_id?: string | null;
  category_id: string;
  amount: number | string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PortfolioRow {
  id: string;
  name: string;
  note?: string | null;
  color?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface AssetRow {
  id: string;
  symbol: string;
  name: string;
  asset_type?: string | null;
  currency: string;
  exchange?: string | null;
  last_price?: number | string | null;
  last_price_at?: string | null;
  manual_price?: number | string | null;
  manual_price_at?: string | null;
  isin?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface InvestmentTxRow {
  id: string;
  portfolio_id: string;
  asset_id: string;
  side: InvestmentSide;
  date: string;
  quantity: number | string;
  price: number | string;
  fees?: number | string | null;
  fx_rate?: number | string | null;
  account_id: string;
  category_id?: string | null;
  vendor_id?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export const fromAccountRow = (r: AccountRow): Account => ({
  id: r.id,
  name: r.name,
  color: r.color,
  initialBalance: Number(r.initial_balance ?? 0),
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toAccountRow = (a: Account) => ({
  id: a.id,
  name: a.name,
  color: a.color,
  initial_balance: a.initialBalance,
  created_at: a.createdAt,
  updated_at: a.updatedAt,
});

export const fromCategoryRow = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  parentId: r.parent_id ?? null,
  color: r.color,
  icon: r.icon,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toCategoryRow = (c: Category) => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  parent_id: c.parentId ?? null,
  color: c.color ?? null,
  icon: c.icon ?? null,
  created_at: c.createdAt,
  updated_at: c.updatedAt,
});

export const fromVendorRow = (r: VendorRow): Vendor => ({
  id: r.id,
  name: r.name,
  color: r.color ?? null,
  icon: r.icon ?? null,
  notes: r.notes ?? null,
  isSystem: Boolean(r.is_system),
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toVendorRow = (v: Vendor) => ({
  id: v.id,
  name: v.name,
  color: v.color ?? null,
  icon: v.icon ?? null,
  notes: v.notes ?? null,
  is_system: Boolean(v.isSystem),
  created_at: v.createdAt,
  updated_at: v.updatedAt,
});

export const fromTxRow = (r: TxRow): Transaction => ({
  id: r.id,
  date: r.date,
  kind: r.kind,
  // account_id ha NOT NULL constraint nello schema, quindi questo è solo
  // defensive. NON usiamo fallback all'uuid legacy PRIMARY_ACCOUNT_ID
  // (apparterebbe al primo utente in multi-tenant): se mai capita un record
  // con account_id null lasciamo stringa vuota → UI mostra "conto sconosciuto"
  // invece di leakare l'identificatore di un altro utente.
  accountId: r.account_id ?? "",
  categoryId: r.category_id,
  vendorId: r.vendor_id ?? null,
  vendor: r.vendor ?? "",
  amount: Number(r.amount),
  notes: r.notes,
  checked: r.checked,
  receiptImage: r.receipt_image,
  // Colonne pianificati (additive, vedi supabase_planned.sql). Defensive:
  // su DB non ancora migrato `r.planned` è undefined → false.
  planned: r.planned ?? false,
  seriesId: r.series_id ?? null,
  investmentTxId: r.investment_tx_id ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toTxRow = (t: Transaction) => ({
  id: t.id,
  date: t.date,
  kind: t.kind,
  account_id: t.accountId,
  category_id: t.categoryId,
  // NOTA multi-tenant: NON facciamo fallback all'UNKNOWN_VENDOR_ID legacy.
  // In modalità multi-utente quell'uuid esiste solo per il primo utente,
  // quindi un secondo utente che lo passasse crearebbe un cross-reference
  // (riga sua → vendor altrui), bloccato dalla FK + RLS. Lo store deve
  // sempre passare un vendorId valido per l'utente corrente (vedi
  // getSystemVendorId nel store).
  vendor_id: t.vendorId,
  vendor: t.vendor,
  amount: t.amount,
  notes: t.notes ?? null,
  checked: t.checked,
  // La colonna è ora un FLAG: l'immagine vera vive su Supabase Storage
  // (bucket "receipts", path <uid>/<txId> — vedi SupabaseRepository.
  // pushReceiptImage), mai più base64 in tabella. Qualunque valore truthy
  // (dataURL appena scattato o marker "@receipt") → marker; il chiamante ha
  // già caricato il file PRIMA della scrittura riga.
  receipt_image: t.receiptImage ? RECEIPT_MARKER : null,
  planned: t.planned ?? false,
  series_id: t.seriesId ?? null,
  investment_tx_id: t.investmentTxId ?? null,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});

export interface ScanMemoryRow {
  id: string;
  fingerprint: string;
  vendor_id?: string | null;
  category_id?: string | null;
  account_id?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export const fromScanMemoryRow = (r: ScanMemoryRow): ScanMemory => ({
  id: r.id,
  fingerprint: r.fingerprint,
  vendorId: r.vendor_id ?? null,
  categoryId: r.category_id ?? null,
  accountId: r.account_id ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toScanMemoryRow = (m: ScanMemory) => ({
  id: m.id,
  fingerprint: m.fingerprint,
  vendor_id: m.vendorId,
  category_id: m.categoryId,
  account_id: m.accountId,
  created_at: m.createdAt,
  updated_at: m.updatedAt,
});

export interface RecurringRuleRow {
  id: string;
  kind: TransactionKind;
  account_id: string;
  category_id?: string | null;
  vendor_id?: string | null;
  vendor?: string | null;
  amount: number | string;
  notes?: string | null;
  frequency: RecurrenceFrequency;
  start_date: string;
  end_date?: string | null;
  active?: boolean | null;
  /** Le date saltate, `yyyy-mm-dd` separate da virgole: un testo solo, così
   *  si cifra come gli altri campi (dicono quando l'utente ha tolto qualcosa). */
  skipped_dates?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export const fromRecurringRuleRow = (r: RecurringRuleRow): RecurringRule => ({
  id: r.id,
  kind: r.kind,
  accountId: r.account_id,
  categoryId: r.category_id ?? null,
  vendorId: r.vendor_id ?? null,
  vendor: r.vendor ?? "",
  amount: Number(r.amount),
  notes: r.notes ?? "",
  frequency: r.frequency,
  startDate: r.start_date,
  endDate: r.end_date ?? null,
  active: r.active ?? true,
  skippedDates: r.skipped_dates ? r.skipped_dates.split(",") : [],
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toRecurringRuleRow = (r: RecurringRule) => ({
  id: r.id,
  kind: r.kind,
  account_id: r.accountId,
  category_id: r.categoryId,
  vendor_id: r.vendorId,
  vendor: r.vendor,
  amount: r.amount,
  notes: r.notes,
  frequency: r.frequency,
  start_date: r.startDate,
  end_date: r.endDate,
  active: r.active,
  skipped_dates: (r.skippedDates ?? []).join(","),
  created_at: r.createdAt,
  updated_at: r.updatedAt,
});

export const fromBudgetRow = (r: BudgetRow): BudgetEntry => ({
  id: r.id,
  monthKey: r.month_key,
  period: (r.period ?? "monthly") as BudgetEntry["period"],
  // null = budget complessivo (cross-conto). Lo manteniamo esplicitamente
  // null senza fallback al PRIMARY: i due hanno semantica diversa.
  accountId: r.account_id ?? null,
  categoryId: r.category_id,
  amount: Number(r.amount),
  updatedAt: r.updated_at ?? r.created_at ?? new Date().toISOString(),
});

export const toBudgetRow = (b: BudgetEntry) => ({
  id: b.id,
  month_key: b.monthKey,
  period: b.period,
  account_id: b.accountId, // può essere null (budget complessivo)
  category_id: b.categoryId,
  amount: b.amount,
  updated_at: b.updatedAt,
});

export const fromPortfolioRow = (r: PortfolioRow): Portfolio => ({
  id: r.id,
  name: r.name,
  note: r.note ?? null,
  color: r.color ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toPortfolioRow = (p: Portfolio) => ({
  id: p.id,
  name: p.name,
  note: p.note ?? null,
  color: p.color ?? null,
  created_at: p.createdAt,
  updated_at: p.updatedAt,
});

export const fromAssetRow = (r: AssetRow): InvestmentAsset => ({
  id: r.id,
  symbol: r.symbol,
  name: r.name,
  assetType: r.asset_type ?? null,
  currency: r.currency,
  exchange: r.exchange ?? null,
  lastPrice: r.last_price != null ? Number(r.last_price) : null,
  lastPriceAt: r.last_price_at ?? null,
  manualPrice: r.manual_price != null ? Number(r.manual_price) : null,
  manualPriceAt: r.manual_price_at ?? null,
  isin: r.isin ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? r.created_at,
});

export const toAssetRow = (a: InvestmentAsset) => ({
  id: a.id,
  symbol: a.symbol,
  name: a.name,
  asset_type: a.assetType ?? null,
  currency: a.currency,
  exchange: a.exchange ?? null,
  last_price: a.lastPrice ?? null,
  last_price_at: a.lastPriceAt ?? null,
  manual_price: a.manualPrice ?? null,
  manual_price_at: a.manualPriceAt ?? null,
  isin: a.isin ?? null,
  created_at: a.createdAt,
  updated_at: a.updatedAt,
});

export const fromInvestmentTxRow = (r: InvestmentTxRow): InvestmentTransaction => ({
  id: r.id,
  portfolioId: r.portfolio_id,
  assetId: r.asset_id,
  side: r.side,
  date: r.date,
  quantity: Number(r.quantity),
  price: Number(r.price),
  fees: Number(r.fees ?? 0),
  fxRate: Number(r.fx_rate ?? 1),
  accountId: r.account_id,
  categoryId: r.category_id ?? null,
  vendorId: r.vendor_id ?? null,
  notes: r.notes ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toInvestmentTxRow = (t: InvestmentTransaction) => ({
  id: t.id,
  portfolio_id: t.portfolioId,
  asset_id: t.assetId,
  side: t.side,
  date: t.date,
  quantity: t.quantity,
  price: t.price,
  fees: t.fees,
  fx_rate: t.fxRate,
  account_id: t.accountId,
  category_id: t.categoryId ?? null,
  vendor_id: t.vendorId ?? null,
  notes: t.notes ?? null,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});
