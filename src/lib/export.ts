import * as XLSX from "xlsx";
import type { Account, BudgetEntry, Category, Transaction } from "./types";
import { MONTHS_IT, monthKey } from "./utils";

export interface ExportData {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
}

/** Costruisce e fa scaricare un file .xlsx con tutti i dati dell'app
 *  organizzati in più sheet. Lavora interamente in browser, nessuna chiamata
 *  esterna. La libreria xlsx era già una dipendenza del progetto.
 *
 *  Sheet generati:
 *   - Movimenti: tutte le transactions (con join leggibile su conto/categoria)
 *   - Conti: lista conti + saldo iniziale + saldo a oggi
 *   - Categorie: con eventuale padre
 *   - Budget: una riga per (mese, conto, categoria)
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
    `FamilyVault_${year}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  const wb = XLSX.utils.book_new();

  // ---- Movimenti ---------------------------------------------------------
  const accById = new Map(data.accounts.map((a) => [a.id, a]));
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const movimenti = data.transactions
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((t) => {
      const cat = t.categoryId ? catById.get(t.categoryId) : null;
      const parent = cat?.parentId ? catById.get(cat.parentId) : null;
      return {
        Data: t.date,
        Tipo: t.kind === "income" ? "Entrata" : "Uscita",
        Conto: accById.get(t.accountId)?.name ?? "—",
        Categoria: cat?.name ?? "Senza categoria",
        "Categoria padre": parent?.name ?? "",
        Fornitore: t.vendor || "",
        Importo: t.amount,
        // Per Excel: mettiamo il segno coerente con la natura del movimento
        // così l'utente può sommare liberamente per ottenere il netto.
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
      // Top-level prima, poi figlie sotto al rispettivo padre.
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

  // ---- Budget ------------------------------------------------------------
  const bud = data.budgets
    .slice()
    .sort((a, b) =>
      a.monthKey === b.monthKey ? 0 : a.monthKey > b.monthKey ? -1 : 1
    )
    .map((b) => ({
      Mese: prettyMonth(b.monthKey),
      Conto: accById.get(b.accountId)?.name ?? "—",
      Categoria: catById.get(b.categoryId)?.name ?? "—",
      Importo: b.amount,
    }));
  const sheetBud = XLSX.utils.json_to_sheet(bud);
  setColumnWidths(sheetBud, [16, 18, 24, 12]);
  XLSX.utils.book_append_sheet(wb, sheetBud, "Budget");

  // ---- Riepilogo annuale -------------------------------------------------
  // Per ogni conto + per "Complessivo" (= tutti), una riga per ogni mese.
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
      // Saltiamo i mesi vuoti del Complessivo solo se davvero zero (per non
      // gonfiare il file con rumore inutile, ma del singolo conto teniamo
      // tutto così l'utente vede gli zeri).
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

  // ---- Scarica ----------------------------------------------------------
  XLSX.writeFile(wb, filename);
}

function prettyMonth(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTHS_IT[Number(m) - 1]} ${y}`;
}

function setColumnWidths(sheet: XLSX.WorkSheet, widths: number[]) {
  // Imposta larghezza colonne per leggibilità (nessun effetto su Numbers, ma
  // utile in Excel/LibreOffice).
  sheet["!cols"] = widths.map((w) => ({ wch: w }));
}
