import type { WorkSheet } from "xlsx";
import { t } from "./i18n/dictionaries";
import { loadXlsx, saveWorkbook } from "./xlsx-save";

type Xlsx = Awaited<ReturnType<typeof loadXlsx>>;
import type {
  Account,
  BudgetEntry,
  Category,
  Transaction,
  Vendor,
} from "./types";
import { monthName, monthKey } from "./utils";
import { getAccountBalance } from "./analytics/summaries";

export interface ExportData {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
}

/** Costruisce e fa scaricare un file .xlsx con tutti i dati dell'app
 *  organizzati in più sheet. Lavora interamente in browser, nessuna chiamata
 *  esterna. La libreria xlsx era già una dipendenza del progetto.
 *
 *  Tutte le intestazioni di colonna, i valori (Entrata/Uscita, Sì/No), i nomi
 *  dei fogli e le etichette ("Complessivo", periodi, mesi) sono LOCALIZZATI
 *  nella lingua attiva (`t()` legge il runtime locale). Le intestazioni delle
 *  colonne combaciano con gli alias accettati dai parser di import
 *  (import-strict.ts / import.ts), quindi il file esportato è ri-importabile
 *  in qualunque lingua senza rinominare nulla.
 *
 *  Sheet generati:
 *   - Movimenti: tutte le transactions (con join leggibile su conto/categoria/fornitore)
 *   - Conti: lista conti + saldo iniziale + saldo a oggi
 *   - Categorie: con eventuale padre
 *   - Fornitori: lista fornitori con conteggio movimenti
 *   - Budget: una riga per (periodo, conto, categoria) — "Complessivo" se accountId null
 *   - Riepilogo annuale: entrate/uscite/saldo per ogni mese dell'anno scelto
 *     ripetuto per ogni conto
 */
export async function exportWorkbook(
  data: ExportData,
  opts: { year?: number; filename?: string } = {}
): Promise<void> {
  const XLSX = await loadXlsx();
  const year = opts.year ?? new Date().getFullYear();
  const filename =
    opts.filename ??
    `BudgetBase_${year}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  const wb = XLSX.utils.book_new();

  // Etichette localizzate, calcolate una volta sola per export. Le intestazioni
  // (COL.*) riusano le chiavi import.col* così il foglio "Movimenti" è
  // ri-importabile in qualunque lingua.
  const incomeWord = t("common.typeIncome");
  const expenseWord = t("common.typeExpense");
  const yesWord = t("common.yes");
  const noWord = t("common.no");
  const overallLabel = t("budget.overall");
  // (Le etichette del foglio Movimenti vivono in buildMovimentiSheet.)
  const COL = {
    type: t("import.colType"),
    account: t("import.colAccount"),
    category: t("import.colCategory"),
    parentCategory: t("import.colParentCategory"),
    amount: t("import.colAmount"),
    notes: t("common.notes"),
    name: t("common.name"),
    color: t("common.color"),
    startingBalance: t("accounts.startingBalanceLabel"),
    totalIncome: t("export.totalIncome"),
    totalExpense: t("export.totalExpense"),
    balanceToday: t("export.balanceToday"),
    txCount: t("export.colTxCount"),
    createdOn: t("export.createdOn"),
    accountId: t("export.colAccountId"),
    categoryId: t("export.colCategoryId"),
    vendorId: t("export.colVendorId"),
    system: t("export.colSystem"),
    period: t("export.colPeriod"),
    year: t("tx.year"),
    month: t("tx.month"),
    income: t("common.incomes"),
    expense: t("common.expenses"),
    balance: t("tx.balance"),
  };

  // ---- Movimenti ---------------------------------------------------------
  const accById = new Map(data.accounts.map((a) => [a.id, a]));
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  XLSX.utils.book_append_sheet(
    wb,
    buildMovimentiSheet(XLSX, data),
    t("nav.transactions")
  );

  // ---- Conti -------------------------------------------------------------
  // ⚠️ «Entrate/Uscite totali» sono di tutta la vita del conto, «Saldo a oggi»
  // no: si ferma a oggi, come la app. Le tre colonne quindi NON tornano a mano
  // se ci sono movimenti con data futura, ed è giusto così — lo dicono le
  // intestazioni. Il saldo passa dalla funzione dell'app e non si ricalcola qui.
  const saldiIniziali = new Map(
    data.accounts.map((a) => [a.id, a.initialBalance])
  );
  const conti = data.accounts.map((a) => {
    const txs = data.transactions.filter((tx) => tx.accountId === a.id);
    const income = txs
      .filter((tx) => tx.kind === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    const expense = txs
      .filter((tx) => tx.kind === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    return {
      [COL.name]: a.name,
      [COL.color]: a.color,
      [COL.startingBalance]: a.initialBalance,
      [COL.totalIncome]: income,
      [COL.totalExpense]: expense,
      [COL.balanceToday]: getAccountBalance(
        data.transactions,
        saldiIniziali,
        a.id
      ),
      [COL.txCount]: txs.length,
      [COL.createdOn]: a.createdAt.slice(0, 10),
      [COL.accountId]: a.id,
    };
  });
  const sheetAcc = XLSX.utils.json_to_sheet(conti);
  setColumnWidths(sheetAcc, [22, 10, 14, 14, 14, 14, 11, 12, 38]);
  XLSX.utils.book_append_sheet(wb, sheetAcc, t("nav.accounts"));

  // ---- Categorie ---------------------------------------------------------
  const categorie = data.categories
    .slice()
    .sort((a, b) => {
      const aParent = a.parentId ?? a.id;
      const bParent = b.parentId ?? b.id;
      if (aParent !== bParent) return aParent.localeCompare(bParent);
      return (a.parentId ? 1 : -1) - (b.parentId ? 1 : -1);
    })
    .map((c) => ({
      [COL.name]: c.name,
      [COL.type]: c.kind === "income" ? incomeWord : expenseWord,
      [COL.parentCategory]: c.parentId
        ? (catById.get(c.parentId)?.name ?? "")
        : "",
      [COL.color]: c.color ?? "",
      [COL.categoryId]: c.id,
    }));
  const sheetCat = XLSX.utils.json_to_sheet(categorie);
  setColumnWidths(sheetCat, [24, 10, 22, 10, 38]);
  XLSX.utils.book_append_sheet(wb, sheetCat, t("nav.categories"));

  // ---- Fornitori ---------------------------------------------------------
  const txCountByVendor = new Map<string, number>();
  for (const tx of data.transactions) {
    if (!tx.vendorId) continue;
    txCountByVendor.set(
      tx.vendorId,
      (txCountByVendor.get(tx.vendorId) ?? 0) + 1
    );
  }
  const fornitori = data.vendors
    .slice()
    .sort((a, b) => {
      // Sistema in fondo, gli altri per nome
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    })
    .map((v) => ({
      [COL.name]: v.name,
      [COL.system]: v.isSystem ? yesWord : noWord,
      [COL.color]: v.color ?? "",
      [COL.notes]: v.notes ?? "",
      [COL.txCount]: txCountByVendor.get(v.id) ?? 0,
      [COL.createdOn]: v.createdAt.slice(0, 10),
      [COL.vendorId]: v.id,
    }));
  const sheetVen = XLSX.utils.json_to_sheet(fornitori);
  setColumnWidths(sheetVen, [22, 8, 10, 30, 10, 12, 38]);
  XLSX.utils.book_append_sheet(wb, sheetVen, t("nav.vendors"));

  // ---- Budget ------------------------------------------------------------
  const bud = data.budgets
    .slice()
    .sort((a, b) =>
      a.monthKey === b.monthKey ? 0 : a.monthKey > b.monthKey ? -1 : 1
    )
    .map((b) => ({
      [COL.period]: prettyPeriod(b.period, b.monthKey),
      [COL.type]: prettyPeriodType(b.period),
      [COL.account]:
        b.accountId === null
          ? overallLabel
          : (accById.get(b.accountId)?.name ?? "—"),
      [COL.category]: catById.get(b.categoryId)?.name ?? "—",
      [COL.amount]: b.amount,
    }));
  const sheetBud = XLSX.utils.json_to_sheet(bud);
  setColumnWidths(sheetBud, [16, 12, 28, 24, 12]);
  XLSX.utils.book_append_sheet(wb, sheetBud, t("nav.budget"));

  // ---- Riepilogo annuale -------------------------------------------------
  const summaryRows: Array<Record<string, string | number>> = [];
  const accountsForSummary: Array<{ id: string | null; name: string }> = [
    { id: null, name: overallLabel },
    ...data.accounts.map((a) => ({ id: a.id, name: a.name })),
  ];
  for (const acc of accountsForSummary) {
    for (let m = 0; m < 12; m++) {
      const key = `${year}-${String(m + 1).padStart(2, "0")}`;
      const filt = data.transactions.filter(
        (tx) =>
          monthKey(tx.date) === key &&
          (acc.id === null || tx.accountId === acc.id)
      );
      const income = filt
        .filter((tx) => tx.kind === "income")
        .reduce((s, tx) => s + tx.amount, 0);
      const expense = filt
        .filter((tx) => tx.kind === "expense")
        .reduce((s, tx) => s + tx.amount, 0);
      if (acc.id === null && income === 0 && expense === 0) continue;
      summaryRows.push({
        [COL.account]: acc.name,
        [COL.year]: year,
        [COL.month]: monthName(m),
        [COL.income]: income,
        [COL.expense]: expense,
        [COL.balance]: income - expense,
      });
    }
  }
  const sheetSum = XLSX.utils.json_to_sheet(summaryRows);
  setColumnWidths(sheetSum, [28, 8, 12, 12, 12, 12]);
  XLSX.utils.book_append_sheet(wb, sheetSum, t("export.sheetYearSummary"));

  await saveWorkbook(wb, filename);
}

function prettyPeriod(period: BudgetEntry["period"], key: string): string {
  if (period === "monthly") return prettyMonth(key);
  if (period === "quarterly") {
    const [y, q] = key.split("-Q");
    return `Q${q} ${y}`;
  }
  return key; // yearly
}

function prettyPeriodType(period: BudgetEntry["period"]): string {
  if (period === "monthly") return t("budget.period_monthly");
  if (period === "quarterly") return t("budget.period_quarterly");
  return t("budget.period_yearly");
}

function prettyMonth(key: string): string {
  const [y, m] = key.split("-");
  return `${monthName(Number(m) - 1)} ${y}`;
}

function setColumnWidths(sheet: WorkSheet, widths: number[]) {
  sheet["!cols"] = widths.map((w) => ({ wch: w }));
}

/** Foglio "Movimenti" (condiviso tra export completo ed export focalizzato):
 *  intestazioni = alias accettati da import-strict → il file è ri-importabile. */
function buildMovimentiSheet(XLSX: Xlsx, data: {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
}): WorkSheet {
  const incomeWord = t("common.typeIncome");
  const expenseWord = t("common.typeExpense");
  const yesWord = t("common.yes");
  const noWord = t("common.no");
  const noCategoryLabel = t("txrow.noCategory");
  const COL = {
    date: t("import.colDate"),
    type: t("import.colType"),
    account: t("import.colAccount"),
    category: t("import.colCategory"),
    parentCategory: t("import.colParentCategory"),
    vendor: t("import.colVendor"),
    amount: t("import.colAmount"),
    signedAmount: t("export.colSignedAmount"),
    notes: t("common.notes"),
    verified: t("export.colVerified"),
    txId: t("export.colTxId"),
  };
  const accById = new Map(data.accounts.map((a) => [a.id, a]));
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const venById = new Map(data.vendors.map((v) => [v.id, v]));
  const movimenti = data.transactions
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((tx) => {
      const cat = tx.categoryId ? catById.get(tx.categoryId) : null;
      const parent = cat?.parentId ? catById.get(cat.parentId) : null;
      const ven = tx.vendorId ? venById.get(tx.vendorId) : null;
      return {
        [COL.date]: tx.date,
        [COL.type]: tx.kind === "income" ? incomeWord : expenseWord,
        [COL.account]: accById.get(tx.accountId)?.name ?? "—",
        [COL.category]: cat?.name ?? noCategoryLabel,
        [COL.parentCategory]: parent?.name ?? "",
        [COL.vendor]: ven?.name ?? tx.vendor ?? "",
        [COL.amount]: tx.amount,
        [COL.signedAmount]: tx.kind === "income" ? tx.amount : -tx.amount,
        [COL.notes]: tx.notes ?? "",
        [COL.verified]: tx.checked ? yesWord : noWord,
        [COL.txId]: tx.id,
      };
    });
  const ws = XLSX.utils.json_to_sheet(movimenti);
  setColumnWidths(ws, [12, 10, 18, 22, 18, 24, 12, 14, 30, 10, 38]);
  return ws;
}

/** Export focalizzato dei SOLI movimenti (xlsx single-sheet, ri-importabile).
 *  `transactions` è la lista GIÀ filtrata dalla pagina (filtri/ricerca/scope):
 *  esporti quello che vedi. */
export async function exportTransactions(data: {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
}): Promise<void> {
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    buildMovimentiSheet(XLSX, data),
    t("nav.transactions")
  );
  await saveWorkbook(
    wb,
    `BudgetBase_transactions_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/** Export focalizzato delle SOLE categorie (xlsx single-sheet). Intestazioni
 *  allineate al formato import (Categoria/Tipo/Colore/Padre) così il file è
 *  ri-importabile; la colonna Icona è informativa (l'import la ignora). Tutto
 *  localizzato nella lingua attiva. */
export async function exportCategories(categories: Category[]): Promise<void> {
  const XLSX = await loadXlsx();
  const byId = new Map(categories.map((c) => [c.id, c]));
  const incomeWord = t("common.typeIncome");
  const expenseWord = t("common.typeExpense");
  const COL = {
    category: t("categories.colCategory"),
    type: t("categories.colType"),
    color: t("categories.colColor"),
    parent: t("categories.colParent"),
    icon: t("common.icon"),
  };
  const rows = categories
    .slice()
    .sort((a, b) => {
      const ap = a.parentId ?? a.id;
      const bp = b.parentId ?? b.id;
      if (ap !== bp) return ap.localeCompare(bp);
      return (a.parentId ? 1 : -1) - (b.parentId ? 1 : -1);
    })
    .map((c) => ({
      [COL.category]: c.name,
      [COL.type]: c.kind === "income" ? incomeWord : expenseWord,
      [COL.color]: c.color ?? "",
      [COL.parent]: c.parentId ? (byId.get(c.parentId)?.name ?? "") : "",
      [COL.icon]: c.icon ?? "",
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  setColumnWidths(ws, [24, 10, 10, 24, 12]);
  XLSX.utils.book_append_sheet(wb, ws, t("nav.categories"));
  await saveWorkbook(
    wb,
    `BudgetBase_categories_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/** Export focalizzato dei SOLI fornitori (xlsx single-sheet). Intestazioni
 *  allineate al formato import (Fornitore/Colore/Note); Icona e Movimenti
 *  informativi (l'import li ignora). Tutto localizzato nella lingua attiva. */
export async function exportVendors(
  vendors: Vendor[],
  transactions: Transaction[] = []
): Promise<void> {
  const XLSX = await loadXlsx();
  const count = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.vendorId) count.set(tx.vendorId, (count.get(tx.vendorId) ?? 0) + 1);
  }
  const COL = {
    vendor: t("import.colVendor"),
    color: t("common.color"),
    notes: t("common.notes"),
    icon: t("common.icon"),
    txCount: t("export.colTxCount"),
  };
  const rows = vendors
    .slice()
    .sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    })
    .map((v) => ({
      [COL.vendor]: v.name,
      [COL.color]: v.color ?? "",
      [COL.notes]: v.notes ?? "",
      [COL.icon]: v.icon ?? "",
      [COL.txCount]: count.get(v.id) ?? 0,
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  setColumnWidths(ws, [24, 10, 28, 12, 10]);
  XLSX.utils.book_append_sheet(wb, ws, t("nav.vendors"));
  await saveWorkbook(
    wb,
    `BudgetBase_vendors_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
