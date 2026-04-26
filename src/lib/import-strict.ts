import * as XLSX from "xlsx";
import type { Account, Category } from "./types";

// =============================================================================
// IMPORT STRICT di MOVIMENTI
// =============================================================================
// Versione "rigorosa" dell'import: il file DEVE avere queste colonne con
// questi nomi esatti (case-insensitive sull'header, case-insensitive sui
// valori per Categoria/Conto/Tipo). Se trova categorie/conti che NON
// esistono già nel DB, NON li crea: restituisce errore.
//
// Motivo: evitare duplicati subdoli (es. "Spesa alimentare" vs "spesa
// alimentare") che farebbero apparire la stessa categoria due volte.
// Meglio bloccare l'import e dire all'utente "Categoria 'X' non esiste"
// così la crea correttamente prima.
//
// Colonne richieste (header case-insensitive):
//   Data        — gg/mm/yyyy o yyyy-mm-dd
//   Tipo        — "Entrata" o "Uscita"
//   Conto       — nome del conto, deve esistere
//   Categoria   — nome della categoria, deve esistere
//   Fornitore   — testo libero (vendor)
//   Importo     — numero positivo
//   Note        — opzionale

export const REQUIRED_HEADERS = [
  "Data",
  "Tipo",
  "Conto",
  "Categoria",
  "Fornitore",
  "Importo",
] as const;
export const OPTIONAL_HEADERS = ["Note"] as const;

export type RequiredHeader = (typeof REQUIRED_HEADERS)[number];

/** Una riga validata pronta per l'import o con errori da risolvere. */
export interface StrictRow {
  rowIndex: number; // 1-based, esclusa l'header
  date: string; // ISO yyyy-mm-dd (vuoto se errore)
  kind: "income" | "expense" | null;
  accountId: string | null;
  categoryId: string | null;
  vendor: string;
  amount: number;
  notes: string;
  /** raw values dal file, per riportare in error message */
  raw: {
    Data: string;
    Tipo: string;
    Conto: string;
    Categoria: string;
    Fornitore: string;
    Importo: string;
    Note: string;
  };
  /** Lista errori della riga (vuota = riga valida). */
  errors: string[];
}

export interface StrictParseResult {
  /** True se il file ha tutti gli header richiesti. */
  headersOk: boolean;
  /** Header trovati nel file. */
  foundHeaders: string[];
  /** Header richiesti che mancano. */
  missingHeaders: string[];
  /** Tutte le righe parsate, sia valide sia con errori. */
  rows: StrictRow[];
}

// -----------------------------------------------------------------------------
// 1) Lettura file e validazione header
// -----------------------------------------------------------------------------

export async function parseStrictFile(file: File): Promise<StrictParseResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) {
    return {
      headersOk: false,
      foundHeaders: [],
      missingHeaders: [...REQUIRED_HEADERS],
      rows: [],
    };
  }

  // Leggi la prima riga come array per recuperare gli header originali, poi
  // leggi le righe come oggetti tramite sheet_to_json (che usa quegli header).
  const aoa: unknown[][] = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: "",
    raw: true,
  });
  const headerRow = (aoa[0] ?? []).map((h) => String(h).trim());
  const foundHeadersLower = headerRow.map((h) => h.toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter(
    (h) => !foundHeadersLower.includes(h.toLowerCase())
  );
  const headersOk = missingHeaders.length === 0;

  // Mappa "label cercata" → indice colonna nel file
  const colIndex: Record<string, number> = {};
  for (const wanted of [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS]) {
    const idx = foundHeadersLower.indexOf(wanted.toLowerCase());
    colIndex[wanted] = idx; // -1 se non trovato
  }

  const rows: StrictRow[] = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] ?? [];
    // se la riga è interamente vuota, la saltiamo (non la conteggiamo nemmeno)
    const isEmpty = row.every(
      (v) => v === undefined || v === null || String(v).trim() === ""
    );
    if (isEmpty) continue;

    const get = (h: string): string => {
      const i = colIndex[h];
      if (i === undefined || i < 0) return "";
      const v = row[i];
      if (v === null || v === undefined) return "";
      return String(v).trim();
    };

    rows.push({
      rowIndex: r,
      date: "",
      kind: null,
      accountId: null,
      categoryId: null,
      vendor: get("Fornitore"),
      amount: 0,
      notes: get("Note"),
      raw: {
        Data: get("Data"),
        Tipo: get("Tipo"),
        Conto: get("Conto"),
        Categoria: get("Categoria"),
        Fornitore: get("Fornitore"),
        Importo: get("Importo"),
        Note: get("Note"),
      },
      errors: [],
    });
  }

  return { headersOk, foundHeaders: headerRow, missingHeaders, rows };
}

// -----------------------------------------------------------------------------
// 2) Validazione e canonicalizzazione delle righe
// -----------------------------------------------------------------------------

export interface ValidateOptions {
  rows: StrictRow[];
  accounts: Account[];
  categories: Category[];
  /** Set di nomi fornitore (lowercased+trim) già visti nelle transactions
   *  esistenti. Se passato, validiamo che il fornitore della riga sia tra
   *  questi (zero "nuovi fornitori"). Se assente, qualsiasi fornitore passa. */
  knownVendors?: Set<string>;
}

/** Esegue tutti i controlli "strict" e popola `errors[]` di ogni riga.
 *  La funzione è IDEMPOTENTE: chiamata due volte sullo stesso input restituisce
 *  lo stesso risultato. Modifica le rows con id risolti se valide. */
export function validateStrictRows(opts: ValidateOptions): StrictRow[] {
  const accountByName = new Map(
    opts.accounts.map((a) => [a.name.toLowerCase().trim(), a])
  );
  const categoryByName = new Map(
    opts.categories.map((c) => [c.name.toLowerCase().trim(), c])
  );

  return opts.rows.map((src) => {
    const r: StrictRow = { ...src, errors: [] };

    // --- Tipo ---
    const tipo = r.raw.Tipo.toLowerCase().trim();
    if (tipo === "entrata" || tipo === "income" || tipo === "+") {
      r.kind = "income";
    } else if (tipo === "uscita" || tipo === "expense" || tipo === "-") {
      r.kind = "expense";
    } else if (!tipo) {
      r.errors.push('campo "Tipo" mancante');
    } else {
      r.errors.push(`Tipo "${r.raw.Tipo}" non valido (atteso "Entrata" o "Uscita")`);
    }

    // --- Data ---
    const date = parseStrictDate(r.raw.Data);
    if (!date) r.errors.push(`Data "${r.raw.Data}" non riconosciuta`);
    else r.date = date;

    // --- Importo ---
    const amount = parseStrictAmount(r.raw.Importo);
    if (amount === null) {
      r.errors.push(`Importo "${r.raw.Importo}" non valido`);
    } else if (amount <= 0) {
      r.errors.push(`Importo deve essere > 0 (trovato ${amount})`);
    } else {
      r.amount = amount;
    }

    // --- Conto ---
    const accKey = r.raw.Conto.toLowerCase().trim();
    if (!accKey) {
      r.errors.push('campo "Conto" mancante');
    } else {
      const acc = accountByName.get(accKey);
      if (!acc) {
        const suggestion = closestNameSuggestion(
          r.raw.Conto,
          opts.accounts.map((a) => a.name)
        );
        r.errors.push(
          `Conto "${r.raw.Conto}" non esiste${suggestion ? ` (forse "${suggestion}"?)` : ""}`
        );
      } else {
        r.accountId = acc.id;
      }
    }

    // --- Categoria ---
    const catKey = r.raw.Categoria.toLowerCase().trim();
    if (!catKey) {
      r.errors.push('campo "Categoria" mancante');
    } else {
      const cat = categoryByName.get(catKey);
      if (!cat) {
        const suggestion = closestNameSuggestion(
          r.raw.Categoria,
          opts.categories.map((c) => c.name)
        );
        r.errors.push(
          `Categoria "${r.raw.Categoria}" non esiste${suggestion ? ` (forse "${suggestion}"?)` : ""}`
        );
      } else if (r.kind && cat.kind !== r.kind) {
        r.errors.push(
          `Categoria "${cat.name}" è di tipo "${cat.kind === "income" ? "Entrata" : "Uscita"}" ma la riga è "${tipo}"`
        );
      } else {
        r.categoryId = cat.id;
      }
    }

    // --- Fornitore (opzionale validare contro lista) ---
    if (opts.knownVendors && r.vendor) {
      const vKey = r.vendor.toLowerCase().trim();
      if (!opts.knownVendors.has(vKey)) {
        const suggestion = closestNameSuggestion(
          r.vendor,
          Array.from(opts.knownVendors)
        );
        r.errors.push(
          `Fornitore "${r.vendor}" mai usato prima${suggestion ? ` (forse "${suggestion}"?)` : ""}`
        );
      }
    }

    return r;
  });
}

// -----------------------------------------------------------------------------
// 3) Generazione template Excel da scaricare
// -----------------------------------------------------------------------------

/** Crea e scarica un .xlsx con header corretti e UNA riga di esempio. */
export function downloadTemplate(opts: {
  accounts: Account[];
  categories: Category[];
}): void {
  const sampleAcc = opts.accounts[0]?.name ?? "Principale";
  const sampleCat =
    opts.categories.find((c) => c.kind === "expense")?.name ??
    "Spesa alimentare";
  const today = new Date().toISOString().slice(0, 10);
  // Costruiamo aoa per controllo esatto degli header e dell'ordine.
  const aoa = [
    [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS],
    [today, "Uscita", sampleAcc, sampleCat, "Esselunga", 24.5, "Spesa di prova"],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [
    { wch: 12 },
    { wch: 10 },
    { wch: 16 },
    { wch: 22 },
    { wch: 22 },
    { wch: 12 },
    { wch: 30 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Movimenti");
  XLSX.writeFile(wb, `FamilyVault_template_movimenti.xlsx`);
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function parseStrictDate(input: string): string | null {
  if (!input) return null;
  const s = input.trim();
  // Excel serial number (es. cellDates=false ci dà numero)
  const asNum = Number(s);
  if (!Number.isNaN(asNum) && asNum > 1000 && asNum < 80000) {
    const d = XLSX.SSF.parse_date_code(asNum);
    if (d?.y) return iso(d.y, d.m, d.d);
  }
  // ISO yyyy-mm-dd o yyyy/mm/dd
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  // gg/mm/yyyy o gg-mm-yyyy o gg.mm.yyyy
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += y < 50 ? 2000 : 1900;
    return iso(y, +m[2], +m[1]);
  }
  return null;
}

function iso(y: number, m: number, d: number): string {
  return `${y.toString().padStart(4, "0")}-${m
    .toString()
    .padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
}

function parseStrictAmount(input: string): number | null {
  if (!input) return null;
  let s = input.trim();
  if (!s) return null;
  // togli simboli
  s = s.replace(/[€$£¥\s]/g, "");
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    const lastComma = s.lastIndexOf(",");
    const lastDot = s.lastIndexOf(".");
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (hasComma) s = s.replace(",", ".");
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  return Math.abs(n);
}

/** Restituisce il nome più simile da `pool` se sopra una soglia di similarità,
 *  utile per dire "forse intendevi X?" quando l'utente sbaglia capitalizzazione
 *  o spazi. */
function closestNameSuggestion(needle: string, pool: string[]): string | null {
  if (!needle || pool.length === 0) return null;
  const A = needle.toLowerCase().trim();
  let best: { name: string; score: number } | null = null;
  for (const p of pool) {
    const B = p.toLowerCase().trim();
    let score = 0;
    if (A === B) score = 1;
    else if (A.includes(B) || B.includes(A)) score = 0.85;
    else {
      const tokensA = new Set(A.split(/[\s\-_/]+/).filter(Boolean));
      const tokensB = new Set(B.split(/[\s\-_/]+/).filter(Boolean));
      let common = 0;
      tokensA.forEach((t) => {
        if (tokensB.has(t)) common++;
      });
      score = common / Math.max(tokensA.size, tokensB.size, 1);
    }
    if (!best || score > best.score) best = { name: p, score };
  }
  return best && best.score >= 0.5 ? best.name : null;
}
