// Parser dedicato per scontrini ITALIANI (con fallback EN). File PURO: nessun
// import, così è testabile in isolamento. L'obiettivo #1 è prendere il TOTALE
// in modo affidabile (mai il subtotale, l'IVA, il resto o il contante), poi la
// data e il nome dell'esercente. Tutto ciò che estrae è comunque MODIFICABILE
// dall'utente nel form.

export interface ParsedReceipt {
  total: number | null;
  date: string | null; // yyyy-mm-dd
  vendor: string | null;
}

// --- Importi ---------------------------------------------------------------

/** Converte una stringa-importo (formati IT/EN) in numero. `NaN` se non valida. */
export function parseAmount(raw: string): number {
  let s = raw.replace(/[^\d.,-]/g, "").trim();
  if (!s) return NaN;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // L'ULTIMO separatore è quello decimale (IT: 1.234,56 · EN: 1,234.56).
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", "."); // decimale = virgola
    } else {
      s = s.replace(/,/g, ""); // decimale = punto
    }
  } else if (hasComma) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (hasDot) {
    // Solo punto: se l'ultimo gruppo è di 3 cifre è un separatore di migliaia
    // (1.234 → 1234), altrimenti è decimale (12.34).
    const after = s.slice(s.lastIndexOf(".") + 1);
    if (after.length === 3) s = s.replace(/\./g, "");
  }
  return parseFloat(s);
}

// Un importo tipo "12,34" / "1.234,56" / "12.34" (2 decimali obbligatori).
const AMOUNT_RE = /-?\d{1,3}(?:[.\s]?\d{3})*[.,]\d{2}(?!\d)/g;

function amountsOnLine(line: string): number[] {
  const out: number[] = [];
  const matches = line.match(AMOUNT_RE);
  if (matches) {
    for (const m of matches) {
      const n = parseAmount(m);
      if (Number.isFinite(n)) out.push(n);
    }
  }
  return out;
}

// --- Totale ----------------------------------------------------------------

// Righe che NON sono mai il totale, anche se contengono "totale".
const TOTAL_EXCLUDE =
  /(sub\s*-?\s*totale|parziale|totale\s*iva|di\s*cui\s*iva|^iva\b|imponibile|sconto|sconti|risparmi|resto|contant|carta|bancomat|\bpos\b|pagament|elettronic|non\s*fiscale|non\s*riscoss|arrotond|\bpezzi\b|\barticoli\b|\bn\.?\s*pezzi)/i;

// Parole-chiave del totale, in ordine di PRIORITÀ (alto = più definitivo).
const TOTAL_KEYWORDS: { re: RegExp; prio: number }[] = [
  { re: /(totale\s*complessivo|totale\s*da\s*pagare|tot\.?\s*da\s*pagare|netto\s*a\s*pagare|totale\s*documento|importo\s*pagato|totale\s*fattura)/i, prio: 4 },
  { re: /(totale\s*(?:euro|eur|€)|totale\s*[:€])/i, prio: 3 },
  { re: /(\btotale\b|\btot\.?\b)/i, prio: 2 },
  { re: /(\bimporto\b)/i, prio: 1 },
];

function totalKeywordPriority(line: string): number {
  if (TOTAL_EXCLUDE.test(line)) return 0;
  for (const k of TOTAL_KEYWORDS) if (k.re.test(line)) return k.prio;
  return 0;
}

/** Estrae il TOTALE dello scontrino. Strategia: righe con keyword "totale"
 *  (escluse subtotale/iva/resto/contante…), scelta per priorità keyword e poi
 *  importo massimo; se la riga keyword non ha importo si guarda la successiva.
 *  Fallback: importo massimo tra le righe "non-pagamento". */
export function extractTotal(text: string): number | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let best: { prio: number; amount: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const prio = totalKeywordPriority(lines[i]);
    if (prio === 0) continue;
    let amts = amountsOnLine(lines[i]);
    // Importo sulla riga successiva (layout "TOTALE\n  12,34").
    if (!amts.length && i + 1 < lines.length && !totalKeywordPriority(lines[i + 1])) {
      amts = amountsOnLine(lines[i + 1]);
    }
    if (!amts.length) continue;
    const amount = Math.max(...amts);
    if (
      !best ||
      prio > best.prio ||
      (prio === best.prio && amount > best.amount)
    ) {
      best = { prio, amount };
    }
  }
  if (best) return best.amount;

  // Fallback: massimo importo escludendo le righe di pagamento/resto/iva.
  const candidates: number[] = [];
  for (const line of lines) {
    if (TOTAL_EXCLUDE.test(line)) continue;
    candidates.push(...amountsOnLine(line));
  }
  const positive = candidates.filter((n) => n > 0);
  if (positive.length) return Math.max(...positive);

  // Ultima spiaggia: qualunque importo.
  const all = amountsOnLine(lines.join(" ")).filter((n) => n > 0);
  return all.length ? Math.max(...all) : null;
}

// --- Data ------------------------------------------------------------------

const DATE_RE = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/g;

function isoIfValid(day: number, month: number, year: number): string | null {
  const currentYear = new Date().getFullYear();
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  if (year < 2000 || year > currentYear + 1) return null;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return Number.isNaN(new Date(iso).getTime()) ? null : iso;
}

/** Data stampata in chiaro (gg/mm/aaaa con `/ . -`). */
function printedDate(text: string): string | null {
  let m: RegExpExecArray | null;
  DATE_RE.lastIndex = 0;
  while ((m = DATE_RE.exec(text)) !== null) {
    let day = Number(m[1]);
    let month = Number(m[2]);
    let year = Number(m[3]);
    if (m[3].length === 2) year = (year > 70 ? 1900 : 2000) + year;
    // Layout aaaa/mm/gg: se "giorno" > 31 e "anno" <= 31, scambia.
    if (day > 31 && year <= 31) {
      const t = day; day = year; year = t;
    }
    const iso = isoIfValid(day, month, year);
    if (iso) return iso;
  }
  return null;
}

/** Data ricavata dal NUMERO DOCUMENTO fiscale (es. Esselunga:
 *  `1036 290625 …` → 29/06/25), quando non c'è una data stampata leggibile.
 *  Cerca un ggmmaa PLAUSIBILE dentro una sequenza lunga di cifre (≥10). */
function fiscalDate(text: string): string | null {
  const runs = text.match(/\d{10,}/g) ?? [];
  for (const run of runs) {
    for (let i = 0; i + 6 <= run.length; i++) {
      const day = Number(run.slice(i, i + 2));
      const month = Number(run.slice(i + 2, i + 4));
      const year = 2000 + Number(run.slice(i + 4, i + 6));
      const iso = isoIfValid(day, month, year);
      if (iso) return iso;
    }
  }
  return null;
}

/** Estrae la data (yyyy-mm-dd): prima la data stampata, poi (fallback) il
 *  ggmmaa dentro il numero documento fiscale. */
export function extractDate(text: string): string | null {
  return printedDate(text) ?? fiscalDate(text);
}

// --- Esercente -------------------------------------------------------------

// Righe che NON sono il nome dell'esercente: anagrafica fiscale, indirizzi, e
// soprattutto intestazioni BANCA/CIRCUITO degli scontrini POS (dove l'esercente
// vero è più sotto, es. "INTESA SANPAOLO … PATENTANDO SRL" → vendor = Patentando).
const VENDOR_SKIP =
  /(scontrino|documento\s*commerciale|documento\s*gestionale|non\s*fiscale|^\*+|codice\s*fiscale|part(?:\.|ita)?\s*iva|\bp\.?\s*iva\b|\bvia\b|\bv\.le\b|\bviale\b|\bcorso\b|\bc\.so\b|\bpiazza\b|\bp\.zza\b|\blargo\b|\btel\b|telefono|\bcap\b|www\.|https?:|@|operatore|\bcassa\b|addetto|grazie|arrivederci|documento\s*n|intesa|sanpaolo|unicredit|\bbnl\b|\bbper\b|\bvisa\b|mastercard|maestro|contactless|bancomat|pagobancomat|\bpos\b|acquisto|transazione|autorizzat|terminale|esercente|circuito)/i;

const VOWEL = /[aeiouàèéìòù]/i;

/** Una riga "sembra un nome" se ha almeno un token di ≥4 lettere con una vocale
 *  (filtra il rumore OCR tipo "i I TT IHL THT" / "opt è"). */
function looksLikeName(line: string): boolean {
  return line.split(/\s+/).some((tok) => {
    const letters = tok.replace(/[^A-Za-zÀ-ÿ]/g, "");
    return letters.length >= 4 && VOWEL.test(letters);
  });
}

/** Nome dell'esercente: prima riga in cima che sembri un nome reale (non
 *  anagrafica/indirizzo/banca, non rumore OCR). */
export function extractVendor(text: string): string | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 10)) {
    if (VENDOR_SKIP.test(line)) continue;
    const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, "");
    if (letters.length < 3) continue;
    const digits = line.replace(/[^\d]/g, "").length;
    if (digits > letters.length) continue; // riga fatta quasi solo di cifre
    if (!looksLikeName(line)) continue; // rumore OCR
    return cleanVendor(line);
  }
  for (const line of lines.slice(0, 10)) {
    if (looksLikeName(line)) return cleanVendor(line);
  }
  return null;
}

function cleanVendor(s: string): string {
  return s
    .replace(/[^A-Za-zÀ-ÿ0-9 &'.\-]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 60);
}

/** Parsing completo del testo di uno scontrino. */
export function parseReceipt(text: string): ParsedReceipt {
  return {
    total: extractTotal(text),
    date: extractDate(text),
    vendor: extractVendor(text),
  };
}
