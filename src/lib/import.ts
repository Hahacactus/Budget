import { t } from "./i18n/dictionaries";
import { loadXlsx, saveWorkbook } from "./xlsx-save";
import type { TransactionKind } from "./types";

export interface ImportRow {
  name: string;
  kind: TransactionKind;
  color?: string;
  /** Nome della categoria padre. Se presente, dopo il parsing l'import
   *  cerca un padre con questo nome (case-insensitive, stesso kind) e
   *  imposta `parentId` di conseguenza. Se non trova nessun padre, il
   *  campo viene ignorato (la categoria diventa top-level). Le sotto-cat
   *  ereditano automaticamente il colore del padre se `color` è vuoto. */
  parent?: string;
}

/** Riga di import per i fornitori. I fornitori non hanno tipo (entrata/uscita)
 *  perché un fornitore può comparire indifferentemente in entrate o uscite
 *  (es. un cliente che ti paga e a cui poi rimborsi qualcosa). */
export interface VendorImportRow {
  name: string;
  color?: string;
  notes?: string;
}

const INCOME_TOKENS = ["entrata", "entrate", "income", "ricavo", "ricavi"];
const EXPENSE_TOKENS = ["uscita", "uscite", "expense", "spesa", "spese", "costo"];

function normaliseKind(value: unknown): TransactionKind | null {
  if (!value) return null;
  const s = String(value).trim().toLowerCase();
  if (INCOME_TOKENS.some((tok) => s.includes(tok))) return "income";
  if (EXPENSE_TOKENS.some((tok) => s.includes(tok))) return "expense";
  return null;
}

/**
 * Parse an Excel/CSV file containing categories.
 * Expected columns (case-insensitive, any order). Accetta intestazioni IT ed EN
 * così un file in inglese viene letto senza rinominare le colonne:
 *   - "categoria" | "category" | "name" | "nome"
 *   - "tipo" | "tipologia" | "type" | "kind"   → entrata/uscita/income/expense
 *   - "colore" | "color"                       → optional hex
 *   - "padre" | "parent" | "categoria padre"   → optional, name della cat padre
 *
 * Se solo una colonna è presente, è trattata come `name` con tipo `expense`.
 * La colonna padre rende la riga una sotto-categoria. Per ereditare il
 * colore del padre, lascia "Colore" vuoto.
 */
export async function parseCategoriesFile(file: File): Promise<ImportRow[]> {
  const XLSX = await loadXlsx();
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: "",
    raw: true,
  });

  const rows: ImportRow[] = [];
  for (const r of json) {
    const lowered: Record<string, unknown> = {};
    for (const k of Object.keys(r)) lowered[k.trim().toLowerCase()] = r[k];

    const name = String(
      lowered["categoria"] ??
        lowered["category"] ??
        lowered["name"] ??
        lowered["nome"] ??
        Object.values(lowered)[0] ??
        ""
    ).trim();
    if (!name) continue;

    const kind =
      normaliseKind(lowered["tipo"]) ??
      normaliseKind(lowered["tipologia"]) ??
      normaliseKind(lowered["type"]) ??
      normaliseKind(lowered["kind"]) ??
      "expense";

    const color =
      typeof lowered["colore"] === "string"
        ? (lowered["colore"] as string).trim() || undefined
        : typeof lowered["color"] === "string"
          ? (lowered["color"] as string).trim() || undefined
          : undefined;

    const parent =
      typeof lowered["padre"] === "string"
        ? (lowered["padre"] as string).trim() || undefined
        : typeof lowered["parent"] === "string"
          ? (lowered["parent"] as string).trim() || undefined
          : typeof lowered["categoria padre"] === "string"
            ? (lowered["categoria padre"] as string).trim() || undefined
            : undefined;

    rows.push({ name, kind, color, parent });
  }
  return rows;
}

/** Genera un template Excel di import categorie pronto da scaricare. Mostra
 *  esempi top-level + sotto-categorie + colore ereditato (color vuoto). */
export async function downloadCategoriesTemplate(): Promise<void> {
  const XLSX = await loadXlsx();
  const exp = t("common.typeExpense");
  const inc = t("common.typeIncome");
  const aoa = [
    [
      t("categories.colCategory"),
      t("categories.colType"),
      t("categories.colColor"),
      t("categories.colParent"),
    ],
    ["Spesa alimentare", exp, "#ef4444", ""],
    ["Supermercato", exp, "", "Spesa alimentare"], // colore ereditato
    ["Frutta e verdura", exp, "#10b981", "Spesa alimentare"], // override
    ["Stipendio", inc, "#22c55e", ""],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{ wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, t("nav.categories"));
  await saveWorkbook(wb, "BudgetBase_template_categories.xlsx");
}

/** Genera un template Excel di import fornitori pronto da scaricare. Colonne
 *  allineate a `parseVendorsFile` (Fornitore, Colore, Note). */
export async function downloadVendorsTemplate(): Promise<void> {
  const XLSX = await loadXlsx();
  const aoa = [
    [t("txform.vendor"), t("common.color"), t("common.notes")],
    ["Esselunga", "#ef4444", "Supermercato"],
    ["Enel", "#3b82f6", "Bolletta luce"],
    ["Datore di lavoro", "#22c55e", "Stipendio mensile"],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{ wch: 24 }, { wch: 12 }, { wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, t("nav.vendors"));
  await saveWorkbook(wb, "BudgetBase_template_vendors.xlsx");
}

/**
 * Parse an Excel/CSV file containing vendors.
 * Expected columns (case-insensitive, any order). Accetta intestazioni IT ed EN:
 *   - "fornitore" | "vendor" | "supplier" | "name" | "nome"  → required
 *   - "colore" | "color"                                     → optional hex
 *   - "note" | "notes" | "descrizione" | "description"       → optional text
 * If only a single column is provided, it is treated as the name.
 *
 * Niente "tipo" perché i fornitori non sono separati per entrata/uscita.
 */
export async function parseVendorsFile(
  file: File
): Promise<VendorImportRow[]> {
  const XLSX = await loadXlsx();
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: "",
    raw: true,
  });

  const rows: VendorImportRow[] = [];
  for (const r of json) {
    const lowered: Record<string, unknown> = {};
    for (const k of Object.keys(r)) lowered[k.trim().toLowerCase()] = r[k];

    const name = String(
      lowered["fornitore"] ??
        lowered["vendor"] ??
        lowered["supplier"] ??
        lowered["name"] ??
        lowered["nome"] ??
        Object.values(lowered)[0] ??
        ""
    ).trim();
    if (!name) continue;

    const color =
      typeof lowered["colore"] === "string"
        ? (lowered["colore"] as string)
        : typeof lowered["color"] === "string"
          ? (lowered["color"] as string)
          : undefined;

    const notes =
      typeof lowered["note"] === "string"
        ? (lowered["note"] as string)
        : typeof lowered["notes"] === "string"
          ? (lowered["notes"] as string)
          : typeof lowered["descrizione"] === "string"
            ? (lowered["descrizione"] as string)
            : typeof lowered["description"] === "string"
              ? (lowered["description"] as string)
              : undefined;

    rows.push({ name, color, notes });
  }
  return rows;
}
