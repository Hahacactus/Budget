import * as XLSX from "xlsx";
import type {
  Account,
  BudgetEntry,
  Category,
  Transaction,
  Vendor,
} from "./types";
import { MONTHS_IT, monthKey } from "./utils";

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
 *  Sheet generati:
 *   - Movimenti: tutte le transactions (con join leggibile su conto/categoria/fornitore)
 *   - Conti: lista conti + saldo iniziale + saldo a oggi
 *   - Categorie: con eventuale padre
 *   - Fornitori: lista fornitori con conteggio movimenti
 *   - Budget: una riga per (periodo, conto, categoria) — "Complessivo" se accountId null
 *   - Riepilogo annuale: entrate/uscite/saldo per ogni mese dell'anno scelto
 *     ripetuto per ogni conto
 */
export function exportWorkbook(
  data: ExportData,
  opts: { year?: number; filename?: string } = {}
): void {
  const year = opts.year ?? new Date().getFullYear();
  const filename =
    opts.filename ??
    `iVault_${year}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  const wb = XLSX.utils.book_new();

  // ---- Movimenti ---------------------------------------------------------
  const accById = new Map(data.accounts.map((a) => [a.id, a]));
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const venById = new Map(data.vendors.map((v) => [v.id, v]));
  const movimenti = data.transactions
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((t) => {
      const cat = t.categoryId ? catById.get(t.categoryId) : null;
      const parent = cat?.parentId ? catById.get(cat.parentId) : null;
      const ven = t.vendorId ? venById.get(t.vendorId) : null;
      return {
        Data: t.date,
        Tipo: t.kind === "income" ? "Entrata" : "Uscita",
        Conto: accById.get(t.accountId)?.name ?? "—",
        Categoria: cat?.name ?? "Senza categoria",
        "Categoria padre": parent?.name ?? "",
        Fornitore: ven?.name ?? t.vendor ?? "",
        Importo: t.amount,
        "Importo con segno": t.kind === "income" ? t.amount : -t.amount,
        Note: t.notes ?? "",
        Verificato: t.checked ? "Sì" : "No",
        "ID Movimento": t.id,
      };
    });
  const sheetMov = XLSX.utils.json_to_sheet(movimenti);
  setColumnWidths(sheetMov, [12, 10, 18, 22, 18, 24, 12, 14, 30, 10, 38]);
  XLSX.utils.book_append_sheet(wb, sheetMov, "Movimenti");

  // ---- Conti -------------------------------------------------------------
  const conti = data.accounts.map((a) => {
    const txs = data.transactions.filter((t) => t.accountId === a.id);
    const income = txs
      .filter((t) => t.kind === "income")
      .reduce((s, t) => s + t.amount, 0);
    const expense = txs
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    return {
      Nome: a.name,
      Colore: a.color,
      "Saldo iniziale": a.initialBalance,
      "Entrate totali": income,
      "Uscite totali": expense,
      "Saldo a oggi": a.initialBalance + income - expense,
      Movimenti: txs.length,
      "Creato il": a.createdAt.slice(0, 10),
      "ID Conto": a.id,
    };
  });
  const sheetAcc = XLSX.utils.json_to_sheet(conti);
  setColumnWidths(sheetAcc, [22, 10, 14, 14, 14, 14, 11, 12, 38]);
  XLSX.utils.book_append_sheet(wb, sheetAcc, "Conti");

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
      Nome: c.name,
      Tipo: c.kind === "income" ? "Entrata" : "Uscita",
      "Categoria padre": c.parentId
        ? (catById.get(c.parentId)?.name ?? "")
        : "",
      Colore: c.color ?? "",
      "ID Categoria": c.id,
    }));
  const sheetCat = XLSX.utils.json_to_sheet(categorie);
  setColumnWidths(sheetCat, [24, 10, 22, 10, 38]);
  XLSX.utils.book_append_sheet(wb, sheetCat, "Categorie");

  // ---- Fornitori ---------------------------------------------------------
  const txCountByVendor = new Map<string, number>();
  for (const t of data.transactions) {
    if (!t.vendorId) continue;
    txCountByVendor.set(t.vendorId, (txCountByVendor.get(t.vendorId) ?? 0) + 1);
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
      Nome: v.name,
      Sistema: v.isSystem ? "Sì" : "No",
      Colore: v.color ?? "",
      Note: v.notes ?? "",
      Movimenti: txCountByVendor.get(v.id) ?? 0,
      "Creato il": v.createdAt.slice(0, 10),
      "ID Fornitore": v.id,
    }));
  const sheetVen = XLSX.utils.json_to_sheet(fornitori);
  setColumnWidths(sheetVen, [22, 8, 10, 30, 10, 12, 38]);
  XLSX.utils.book_append_sheet(wb, sheetVen, "Fornitori");

  // ---- Budget ------------------------------------------------------------
  const bud = data.budgets
    .slice()
    .sort((a, b) =>
      a.monthKey === b.monthKey ? 0 : a.monthKey > b.monthKey ? -1 : 1
    )
    .map((b) => ({
      Periodo: prettyPeriod(b.period, b.monthKey),
      Tipo: prettyPeriodType(b.period),
      Conto:
        b.accountId === null
          ? "Complessivo (tutti i conti)"
          : (accById.get(b.accountId)?.name ?? "—"),
      Categoria: catById.get(b.categoryId)?.name ?? "—",
      Importo: b.amount,
    }));
  const sheetBud = XLSX.utils.json_to_sheet(bud);
  setColumnWidths(sheetBud, [16, 12, 28, 24, 12]);
  XLSX.utils.book_append_sheet(wb, sheetBud, "Budget");

  // ---- Riepilogo annuale -------------------------------------------------
  const summaryRows: Array<Record<string, string | number>> = [];
  const accountsForSummary: Array<{ id: string | null; name: string }> = [
    { id: null, name: "Complessivo (tutti i conti)" },
    ...data.accounts.map((a) => ({ id: a.id, name: a.name })),
  ];
  for (const acc of accountsForSummary) {
    for (let m = 0; m < 12; m++) {
      const key = `${year}-${String(m + 1).padStart(2, "0")}`;
      const filt = data.transactions.filter(
        (t) => monthKey(t.date) === key && (acc.id === null || t.accountId === acc.id)
      );
      const income = filt
        .filter((t) => t.kind === "income")
        .reduce((s, t) => s + t.amount, 0);
      const expense = filt
        .filter((t) => t.kind === "expense")
        .reduce((s, t) => s + t.amount, 0);
      if (acc.id === null && income === 0 && expense === 0) continue;
      summaryRows.push({
        Conto: acc.name,
        Anno: year,
        Mese: MONTHS_IT[m],
        Entrate: income,
        Uscite: expense,
        Saldo: income - expense,
      });
    }
  }
  const sheetSum = XLSX.utils.json_to_sheet(summaryRows);
  setColumnWidths(sheetSum, [28, 8, 12, 12, 12, 12]);
  XLSX.utils.book_append_sheet(wb, sheetSum, "Riepilogo annuale");

  XLSX.writeFile(wb, filename);
}

function prettyPeriod(
  period: BudgetEntry["period"],
  key: string
): string {
  if (period === "monthly") return prettyMonth(key);
  if (period === "quarterly") {
    const [y, q] = key.split("-Q");
    return `Q${q} ${y}`;
  }
  return key; // yearly
}

function prettyPeriodType(period: BudgetEntry["period"]): string {
  if (period === "monthly") return "Mensile";
  if (period === "quarterly") return "Trimestrale";
  return "Annuale";
}

function prettyMonth(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTHS_IT[Number(m) - 1]} ${y}`;
}

function setColumnWidths(sheet: XLSX.WorkSheet, widths: number[]) {
  sheet["!cols"] = widths.map((w) => ({ wch: w }));
}

/** Export focalizzato delle SOLE categorie (xlsx single-sheet). Intestazioni
 *  allineate al formato import (Categoria/Tipo/Colore/Padre) così il file è
 *  ri-importabile; la colonna Icona è informativa (l'import la ignora). */
export function exportCategories(categories: Category[]): void {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rows = categories
    .slice()
    .sort((a, b) => {
      const ap = a.parentId ?? a.id;
      const bp = b.parentId ?? b.id;
      if (ap !== bp) return ap.localeCompare(bp);
      return (a.parentId ? 1 : -1) - (b.parentId ? 1 : -1);
    })
    .map((c) => ({
      Categoria: c.name,
      Tipo: c.kind === "income" ? "Entrata" : "Uscita",
      Colore: c.color ?? "",
      Padre: c.parentId ? (byId.get(c.parentId)?.name ?? "") : "",
      Icona: c.icon ?? "",
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  setColumnWidths(ws, [24, 10, 10, 24, 12]);
  XLSX.utils.book_append_sheet(wb, ws, "Categorie");
  XLSX.writeFile(
    wb,
    `iVault_categorie_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/** Export focalizzato dei SOLI fornitori (xlsx single-sheet). Intestazioni
 *  allineate al formato import (Fornitore/Colore/Note); Icona e Movimenti
 *  informativi (l'import li ignora). */
export function exportVendors(
  vendors: Vendor[],
  transactions: Transaction[] = []
): void {
  const count = new Map<string, number>();
  for (const t of transactions) {
    if (t.vendorId) count.set(t.vendorId, (count.get(t.vendorId) ?? 0) + 1);
  }
  const rows = vendors
    .slice()
    .sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    })
    .map((v) => ({
      Fornitore: v.name,
      Colore: v.color ?? "",
      Note: v.notes ?? "",
      Icona: v.icon ?? "",
      Movimenti: count.get(v.id) ?? 0,
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  setColumnWidths(ws, [24, 10, 28, 12, 10]);
  XLSX.utils.book_append_sheet(wb, ws, "Fornitori");
  XLSX.writeFile(
    wb,
    `iVault_fornitori_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
