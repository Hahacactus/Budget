import * as XLSX from "xlsx";
import { t } from "./i18n/dictionaries";
import { saveWorkbook } from "./xlsx-save";
import type { Account, Category, Vendor } from "./types";

// =============================================================================
// IMPORT STRICT di MOVIMENTI
// =============================================================================
// Versione "rigorosa" dell'import: il file DEVE avere queste colonne con
// questi nomi esatti (case-insensitive sull'header, case-insensitive sui
// valori per Categoria/Conto/Tipo/Fornitore). Se trova categorie/conti/
// fornitori che NON esistono già nel DB, NON li crea: restituisce errore.
//
// L'utente può:
//  1. Scaricare il template per partire da uno schema corretto
//  2. Importare SOLO le righe valide saltando quelle con errori
//  3. Auto-correggere singoli errori cliccando "Correggi → suggerimento"
//
// Colonne richieste (header case-insensitive):
//   Data             — gg/mm/yyyy o yyyy-mm-dd
//   Tipo             — "Entrata" o "Uscita"
//   Conto            — nome del conto, deve esistere
//   Categoria        — nome della categoria, deve esistere
//   Fornitore        — nome del fornitore, deve esistere
//   Importo          — numero positivo
//   Note             — opzionale
//   Categoria padre  — opzionale. Disambigua quando esistono una top-level
//                      e una sotto-cat. con lo STESSO nome (es. "Vario"
//                      sotto "Animali" + "Vario" top-level). Senza questa
//                      colonna, il match preferisce sempre la top-level.

export const REQUIRED_HEADERS = [
  "Data",
  "Tipo",
  "Conto",
  "Categoria",
  "Fornitore",
  "Importo",
] as const;
export const OPTIONAL_HEADERS = ["Note", "Categoria padre"] as const;

/** Alias di intestazione accettati per ogni colonna canonica (case-insensitive).
 *  Così un file in INGLESE (Date/Type/Account/Category/Vendor/Amount/Notes/
 *  Parent category) viene letto senza dover rinominare le colonne in italiano.
 *  La chiave è il nome canonico interno (resta italiano per retrocompat con
 *  StrictRow.raw); i valori sono i nomi accettati nell'header del file. */
const HEADER_ALIASES: Record<string, string[]> = {
  Data: ["data", "date"],
  Tipo: ["tipo", "tipologia", "type", "kind"],
  Conto: ["conto", "account"],
  Categoria: ["categoria", "category"],
  Fornitore: ["fornitore", "vendor", "supplier", "merchant", "payee"],
  Importo: ["importo", "amount", "value"],
  Note: ["note", "notes", "descrizione", "description"],
  "Categoria padre": [
    "categoria padre",
    "parent category",
    "parent",
    "padre",
  ],
};

/** Indice della colonna che corrisponde all'header canonico `wanted`,
 *  confrontando l'header del file con la lista di alias (IT + EN). -1 se assente. */
function findHeaderIndex(foundLower: string[], wanted: string): number {
  const aliases = HEADER_ALIASES[wanted] ?? [wanted.toLowerCase()];
  for (let i = 0; i < foundLower.length; i++) {
    if (aliases.includes(foundLower[i])) return i;
  }
  return -1;
}

/** Suggerimento di auto-correzione per un singolo campo della riga. Se
 *  presente, l'UI mostra un bottone "Correggi → X" che applica `to` al raw e
 *  rivalida la riga. */
export interface FieldSuggestion {
  /** Valore attualmente nel file (sbagliato). */
  from: string;
  /** Valore proposto come fix (esistente nel DB). */
  to: string;
  /** Id risolto del conto/categoria/fornitore proposto. */
  resolvedId: string;
  /** Solo per Categoria: se la categoria suggerita è una sotto-categoria,
   *  contiene il nome del padre da scrivere in raw.CategoriaPadre per
   *  disambiguare. Stringa vuota = top-level (rimuove eventuale padre). */
  toParent?: string;
}

/** Una riga validata pronta per l'import o con errori da risolvere. */
export interface StrictRow {
  rowIndex: number; // 1-based, esclusa l'header
  date: string; // ISO yyyy-mm-dd (vuoto se errore)
  kind: "income" | "expense" | null;
  accountId: string | null;
  categoryId: string | null;
  vendorId: string | null;
  vendor: string;
  amount: number;
  notes: string;
  raw: {
    Data: string;
    Tipo: string;
    Conto: string;
    Categoria: string;
    /** Opzionale. Quando presente, disambigua la categoria nei casi di
     *  collisione di nome (es. "Vario" top-level vs "Vario" sotto "Animali"). */
    CategoriaPadre: string;
    Fornitore: string;
    Importo: string;
    Note: string;
  };
  /** Lista errori della riga (vuota = riga valida). */
  errors: string[];
  /** Suggerimenti di auto-correzione per i campi che hanno un match plausibile.
   *  Solo per Conto / Categoria / Fornitore (i campi numerici/data sono
   *  rischiosi da auto-correggere). */
  suggestions: {
    Conto?: FieldSuggestion;
    Categoria?: FieldSuggestion;
    Fornitore?: FieldSuggestion;
  };
}

export interface StrictParseResult {
  headersOk: boolean;
  foundHeaders: string[];
  missingHeaders: string[];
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

  const aoa: unknown[][] = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: "",
    raw: true,
  });
  const headerRow = (aoa[0] ?? []).map((h) => String(h).trim());
  const foundHeadersLower = headerRow.map((h) => h.toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter(
    (h) => findHeaderIndex(foundHeadersLower, h) < 0
  );
  const headersOk = missingHeaders.length === 0;

  const colIndex: Record<string, number> = {};
  for (const wanted of [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS]) {
    colIndex[wanted] = findHeaderIndex(foundHeadersLower, wanted);
  }

  const rows: StrictRow[] = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] ?? [];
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
      vendorId: null,
      vendor: get("Fornitore"),
      amount: 0,
      notes: get("Note"),
      raw: {
        Data: get("Data"),
        Tipo: get("Tipo"),
        Conto: get("Conto"),
        Categoria: get("Categoria"),
        CategoriaPadre: get("Categoria padre"),
        Fornitore: get("Fornitore"),
        Importo: get("Importo"),
        Note: get("Note"),
      },
      errors: [],
      suggestions: {},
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
  vendors: Vendor[];
}

export function validateStrictRows(opts: ValidateOptions): StrictRow[] {
  const maps = buildNameMaps(opts);
  return opts.rows.map((src) => validateOneRow(src, opts, maps));
}

interface NameMaps {
  accountByName: Map<string, Account>;
  vendorByName: Map<string, Vendor>;
  /** Indice categorie per disambiguare nomi duplicati (es. una top-level
   *  "Vario" + una sotto "Animali > Vario"). Vedi findCategory. */
  categoryById: Map<string, Category>;
}

function buildNameMaps(opts: ValidateOptions): NameMaps {
  return {
    accountByName: new Map(
      opts.accounts.map((a) => [a.name.toLowerCase().trim(), a])
    ),
    vendorByName: new Map(
      opts.vendors.map((v) => [v.name.toLowerCase().trim(), v])
    ),
    categoryById: new Map(opts.categories.map((c) => [c.id, c])),
  };
}

// -----------------------------------------------------------------------------
// Lookup categoria con disambiguazione padre/figlia
// -----------------------------------------------------------------------------

interface CategoryLookupResult {
  category: Category | null;
  /** Quando category è null, contiene il messaggio di errore già formattato. */
  error: string | null;
  /** Suggerimento per fuzzy-match quando il nome non esiste affatto. */
  suggestion: {
    name: string;
    parentName: string;
    id: string;
  } | null;
}

/** Trova una categoria in base a (nome figlio, nome padre opzionale).
 *
 *  Regole:
 *  - Se `parentName` è valorizzato → match esatto solo su categorie figlie
 *    di un padre con quel nome.
 *  - Se non c'è padre → se esiste una sola categoria con quel nome, match
 *    diretto. Se ce ne sono N, preferisci la top-level (parentId === null).
 *    Se zero top-level e N>1 sotto, errore "ambiguo, specifica padre".
 *  - Se nome non esiste, ritorna suggestion fuzzy.
 *
 *  Inoltre `childName` viene pre-parsato: se contiene " > " o " / ", la
 *  parte prima viene usata come padre (es. "Animali > Vario" diventa
 *  child="Vario", parent="Animali") — utile per override manuali UI. */
export function findCategory(
  categories: Category[],
  childName: string,
  parentName: string
): CategoryLookupResult {
  // Pre-process: estrai padre da "Padre > Figlia" o "Padre / Figlia"
  let child = childName;
  let parent = parentName;
  const splitMatch = childName.match(/^(.+?)\s*[>/→]\s*(.+)$/);
  if (splitMatch && !parent) {
    parent = splitMatch[1].trim();
    child = splitMatch[2].trim();
  }
  const childKey = child.toLowerCase().trim();
  const parentKey = parent.toLowerCase().trim();

  if (!childKey) {
    return { category: null, error: 'campo "Categoria" mancante', suggestion: null };
  }

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const matches = categories.filter(
    (c) => c.name.toLowerCase().trim() === childKey
  );

  if (matches.length === 0) {
    const sug = fuzzyCategorySuggestion(categories, child);
    return {
      category: null,
      error: `Categoria "${child}" non esiste${sug ? ` (forse "${sug.label}"?)` : ""}`,
      suggestion: sug
        ? { name: sug.name, parentName: sug.parentName, id: sug.id }
        : null,
    };
  }

  if (parentKey) {
    // Padre specificato → match disambiguato esatto
    const matched = matches.find((m) => {
      if (!m.parentId) {
        // Anche il padre potrebbe essere "Senza padre" / "" — accettiamo
        // entrambi solo se l'utente NON specifica un padre. Se specifica
        // un padre, deve essere una sotto-cat.
        return false;
      }
      const p = categoryById.get(m.parentId);
      return p?.name.toLowerCase().trim() === parentKey;
    });
    if (matched) {
      return { category: matched, error: null, suggestion: null };
    }
    // Se ha specificato padre ma esiste solo top-level, suggeriscilo
    const topMatch = matches.find((m) => !m.parentId);
    return {
      category: null,
      error: `Categoria "${child}" sotto "${parent}" non esiste${
        topMatch ? ` (esiste come categoria top-level)` : ""
      }`,
      suggestion: topMatch
        ? { name: topMatch.name, parentName: "", id: topMatch.id }
        : null,
    };
  }

  // Nessun padre specificato
  if (matches.length === 1) {
    return { category: matches[0], error: null, suggestion: null };
  }
  const topLevels = matches.filter((m) => !m.parentId);
  if (topLevels.length === 1) {
    // Più match ma una sola top-level: la preferiamo (fix bug "Vario").
    return { category: topLevels[0], error: null, suggestion: null };
  }
  if (topLevels.length > 1) {
    return {
      category: null,
      error: `Categoria "${child}" ambigua: esistono ${topLevels.length} categorie top-level con questo nome. Specifica "Categoria padre".`,
      suggestion: null,
    };
  }
  // 0 top-level, >1 sotto-cat. con stesso nome
  const parentNames = matches
    .map((m) => categoryById.get(m.parentId ?? "")?.name ?? "?")
    .join(", ");
  return {
    category: null,
    error: `Categoria "${child}" esiste solo come sotto-categoria di: ${parentNames}. Specifica "Categoria padre".`,
    suggestion: {
      name: matches[0].name,
      parentName: categoryById.get(matches[0].parentId!)?.name ?? "",
      id: matches[0].id,
    },
  };
}

/** Suggerimento fuzzy basato sui nomi delle categorie. Ritorna anche il
 *  nome padre per costruire una label "Padre > Figlia" visualizzabile. */
function fuzzyCategorySuggestion(
  categories: Category[],
  needle: string
): { name: string; parentName: string; id: string; label: string } | null {
  const closest = closestNameSuggestion(
    needle,
    categories.map((c) => c.name)
  );
  if (!closest) return null;
  const target = categories.find((c) => c.name === closest);
  if (!target) return null;
  const parent = target.parentId
    ? categories.find((c) => c.id === target.parentId)
    : null;
  return {
    name: target.name,
    parentName: parent?.name ?? "",
    id: target.id,
    label: parent ? `${parent.name} > ${target.name}` : target.name,
  };
}

function validateOneRow(
  src: StrictRow,
  opts: ValidateOptions,
  maps: NameMaps
): StrictRow {
  const r: StrictRow = { ...src, errors: [], suggestions: {} };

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
    const acc = maps.accountByName.get(accKey);
    if (!acc) {
      const suggestion = closestNameSuggestion(
        r.raw.Conto,
        opts.accounts.map((a) => a.name)
      );
      r.errors.push(
        `Conto "${r.raw.Conto}" non esiste${suggestion ? ` (forse "${suggestion}"?)` : ""}`
      );
      if (suggestion) {
        const target = opts.accounts.find((a) => a.name === suggestion);
        if (target) {
          r.suggestions.Conto = {
            from: r.raw.Conto,
            to: suggestion,
            resolvedId: target.id,
          };
        }
      }
    } else {
      r.accountId = acc.id;
    }
  }

  // --- Categoria (con disambiguazione padre/figlia) ---
  const lookup = findCategory(
    opts.categories,
    r.raw.Categoria,
    r.raw.CategoriaPadre
  );
  if (lookup.category) {
    if (r.kind && lookup.category.kind !== r.kind) {
      r.errors.push(
        `Categoria "${lookup.category.name}" è di tipo "${lookup.category.kind === "income" ? "Entrata" : "Uscita"}" ma la riga è "${tipo}"`
      );
    } else {
      r.categoryId = lookup.category.id;
    }
  } else if (lookup.error) {
    r.errors.push(lookup.error);
    if (lookup.suggestion) {
      r.suggestions.Categoria = {
        from: r.raw.Categoria,
        to: lookup.suggestion.name,
        resolvedId: lookup.suggestion.id,
        toParent: lookup.suggestion.parentName,
      };
    }
  }

  // --- Fornitore ---
  const venKey = r.raw.Fornitore.toLowerCase().trim();
  if (!venKey) {
    r.errors.push('campo "Fornitore" mancante');
  } else {
    const ven = maps.vendorByName.get(venKey);
    if (!ven) {
      const suggestion = closestNameSuggestion(
        r.raw.Fornitore,
        opts.vendors.map((v) => v.name)
      );
      r.errors.push(
        `Fornitore "${r.raw.Fornitore}" non esiste${suggestion ? ` (forse "${suggestion}"?)` : ""}`
      );
      if (suggestion) {
        const target = opts.vendors.find((v) => v.name === suggestion);
        if (target) {
          r.suggestions.Fornitore = {
            from: r.raw.Fornitore,
            to: suggestion,
            resolvedId: target.id,
          };
        }
      }
    } else {
      r.vendorId = ven.id;
      r.vendor = ven.name;
    }
  }

  return r;
}

/** Applica una correzione (suggestion) a una riga: modifica il raw + l'id
 *  risolto e rivalida tutto. Restituisce una nuova StrictRow.
 *  Per Categoria: se il suggerimento è una sotto-categoria (sug.toParent
 *  non vuoto), scrive anche raw.CategoriaPadre per disambiguare. */
export function applyRowSuggestion(
  row: StrictRow,
  field: "Conto" | "Categoria" | "Fornitore",
  opts: ValidateOptions
): StrictRow {
  const sug = row.suggestions[field];
  if (!sug) return row;
  const newRaw = { ...row.raw, [field]: sug.to };
  if (field === "Categoria" && sug.toParent !== undefined) {
    newRaw.CategoriaPadre = sug.toParent;
  }
  const newRow: StrictRow = { ...row, raw: newRaw };
  return validateOneRow(newRow, opts, buildNameMaps(opts));
}

/** Override manuale di un campo della riga: l'utente sceglie un target
 *  diverso da quello suggerito (es. preferisce "Coop" invece del proposto
 *  "Conad" per la voce "Coopp"). Imposta `raw[field] = targetName` e
 *  rivalida l'intera riga. Se `targetName` è il nome di un account/cat/
 *  vendor esistente, l'errore viene risolto automaticamente. Se non
 *  esiste, la riga rimane in errore (e mostrerà eventualmente un nuovo
 *  suggerimento di fuzzy-match più vicino).
 *
 *  Differenza vs applyRowSuggestion: questa accetta un targetName libero,
 *  non si appoggia a row.suggestions[field], quindi può "scavalcare" il
 *  suggerimento automatico con la scelta dell'utente. */
export function applyManualOverride(
  row: StrictRow,
  field: "Conto" | "Categoria" | "Fornitore",
  targetName: string,
  opts: ValidateOptions,
  /** Solo per Categoria: nome del padre da scrivere in raw.CategoriaPadre
   *  per disambiguare. Se undefined, NON tocca raw.CategoriaPadre (cioè
   *  preserva quello che c'è). Se stringa vuota "", pulisce il padre
   *  esistente (selezione esplicita di una top-level). */
  targetParent?: string
): StrictRow {
  const newRaw = { ...row.raw, [field]: targetName };
  if (field === "Categoria" && targetParent !== undefined) {
    newRaw.CategoriaPadre = targetParent;
  }
  const newRow: StrictRow = { ...row, raw: newRaw };
  return validateOneRow(newRow, opts, buildNameMaps(opts));
}

// -----------------------------------------------------------------------------
// 3) Generazione template Excel da scaricare
// -----------------------------------------------------------------------------

export async function downloadTemplate(opts: {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
}): Promise<void> {
  const sampleAcc = opts.accounts[0]?.name ?? "Principale";
  const categoryById = new Map(opts.categories.map((c) => [c.id, c]));
  // Esempio 1: categoria top-level
  const sampleTop =
    opts.categories.find((c) => c.kind === "expense" && !c.parentId)?.name ??
    "Spesa alimentare";
  // Esempio 2: sotto-categoria (per mostrare l'uso della colonna padre)
  const sampleSub = opts.categories.find(
    (c) => c.kind === "expense" && c.parentId
  );
  const sampleSubName = sampleSub?.name ?? "Bollette";
  const sampleSubParent =
    sampleSub && sampleSub.parentId
      ? (categoryById.get(sampleSub.parentId)?.name ?? "")
      : "Casa";
  const sampleVen =
    opts.vendors.find((v) => !v.isSystem)?.name ?? "Sconosciuto";
  const today = new Date().toISOString().slice(0, 10);
  // Header + valore "Tipo" localizzati: un utente EN scarica un template con
  // colonne inglesi (Date/Type/…) e valore "Expense". Il parser accetta
  // comunque entrambe le lingue (vedi HEADER_ALIASES + parsing del Tipo).
  const headerRow = [
    t("import.colDate"),
    t("import.colType"),
    t("import.colAccount"),
    t("import.colCategory"),
    t("import.colVendor"),
    t("import.colAmount"),
    t("import.colNotes"),
    t("import.colParentCategory"),
  ];
  const expenseWord = t("common.typeExpense");
  const aoa: (string | number)[][] = [
    headerRow,
    // Riga 1: categoria top-level — la colonna "Categoria padre" è vuota
    [today, expenseWord, sampleAcc, sampleTop, sampleVen, 24.5, t("import.sampleNote1"), ""],
    // Riga 2: sotto-categoria — la colonna "Categoria padre" disambigua
    [today, expenseWord, sampleAcc, sampleSubName, sampleVen, 75, t("import.sampleNote2"), sampleSubParent],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [
    { wch: 12 }, // Data
    { wch: 10 }, // Tipo
    { wch: 16 }, // Conto
    { wch: 22 }, // Categoria
    { wch: 22 }, // Fornitore
    { wch: 12 }, // Importo
    { wch: 30 }, // Note
    { wch: 22 }, // Categoria padre
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, t("import.templateSheet"));
  await saveWorkbook(wb, `BudgetBase_template.xlsx`);
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function parseStrictDate(input: string): string | null {
  if (!input) return null;
  const s = input.trim();
  const asNum = Number(s);
  if (!Number.isNaN(asNum) && asNum > 1000 && asNum < 80000) {
    const d = XLSX.SSF.parse_date_code(asNum);
    if (d?.y) return iso(d.y, d.m, d.d);
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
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

function closestNameSuggestion(needle: string, pool: string[]): string | null {
  if (!needle || pool.length === 0) return null;
  const A = needle.toLowerCase().trim();
  // Tracciamo sia score (per ordinare i candidati) sia lev (per regole speciali
  // su differenze piccole: 1-2 char insertions/deletions/substitutions devono
  // sempre venire suggerite anche su parole corte).
  let best: { name: string; score: number; lev: number } | null = null;
  for (const p of pool) {
    const B = p.toLowerCase().trim();
    let score = 0;
    let lev = levenshtein(A, B);
    if (A === B) score = 1;
    else if (A.includes(B) || B.includes(A)) score = 0.85;
    else {
      const tokensA = new Set(A.split(/[\s\-_/]+/).filter(Boolean));
      const tokensB = new Set(B.split(/[\s\-_/]+/).filter(Boolean));
      let common = 0;
      tokensA.forEach((t) => {
        if (tokensB.has(t)) common++;
      });
      const tokenScore = common / Math.max(tokensA.size, tokensB.size, 1);
      const maxLen = Math.max(A.length, B.length, 1);
      const levScore = 1 - lev / maxLen;
      score = Math.max(tokenScore, levScore);
    }
    if (
      !best ||
      score > best.score ||
      (score === best.score && lev < best.lev)
    ) {
      best = { name: p, score, lev };
    }
  }
  if (!best) return null;
  // Regola 1: differenza ≤ 2 caratteri → sempre suggerito (fix "Esslunga"
  // → "Esselunga", "Enni" → "Enel", "T-V" → "TV"). Indipendente dalla
  // lunghezza per non perdere typo su nomi corti.
  if (best.lev <= 2) return best.name;
  // Regola 2: somiglianza generale ≥ 0.45 → suggerito (più permissiva di
  // prima per pescare anche match parziali utili).
  if (best.score >= 0.45) return best.name;
  return null;
}

/** Levenshtein distance — DP O(m·n). Per stringhe di nomi ≤30 chars è banale. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}
