// Parser dedicato per scontrini ITALIANI (con fallback EN). File PURO: l'unico
// import è un TIPO (OcrWord, cancellato a runtime) — testabile in isolamento. L'obiettivo #1 è prendere il TOTALE
// in modo affidabile (mai il subtotale, l'IVA, il resto o il contante), poi la
// data, il nome dell'esercente e la PARTITA IVA (fingerprint stabile per
// l'apprendimento — vedi suggest.ts). Tutto ciò che estrae è comunque
// MODIFICABILE dall'utente nel form.

import type { OcrWord } from "./layout";

export interface ParsedReceipt {
  total: number | null;
  date: string | null; // yyyy-mm-dd
  vendor: string | null;
  /** Partita IVA dell'esercente (11 cifre, checksum VERIFICATO — mai cifre
   *  OCR sbagliate). È stampata su ogni scontrino fiscale italiano: è
   *  l'impronta più affidabile per riconoscere lo stesso esercente. */
  piva: string | null;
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

// DATE e ORARI dentro la riga: MAI importi (bug reale: "19/07/2026 10:00"
// corrotto in "2026.10" dall'OCR/merge → totale "2026,10 €"). Si cancellano
// dalla riga PRIMA di cercare gli importi.
const DATE_IN_LINE_RE = /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g;
const TIME_IN_LINE_RE = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;

/** Importi su una riga di testo (date/orari/%/codici esclusi). Esportata per
 *  l'estrazione box-based del totale (layout.ts). */
export function amountsOnLine(line: string): number[] {
  const cleaned = line
    .replace(DATE_IN_LINE_RE, " ")
    .replace(TIME_IN_LINE_RE, " ");
  const out: number[] = [];
  for (const m of cleaned.matchAll(AMOUNT_RE)) {
    const idx = m.index ?? 0;
    // Attaccato a cifre, "/" o "-" = pezzo di un run più lungo (anno "…2026.10",
    // codici documento "2543-0030"): non è un importo.
    const before = idx > 0 ? cleaned[idx - 1] : "";
    if (/[\d/\-]/.test(before)) continue;
    const after = cleaned.slice(idx + m[0].length);
    // PERCENTUALI ("10,00 %", "22,00%") = aliquote IVA, MAI importi: era la
    // causa del bug "totale 10€ perché ha visto il 10% dell'IVA".
    if (/^\s*%/.test(after)) continue;
    // Seguito da ":" = orario ("…2026.10:00"): non è un importo.
    if (after.startsWith(":")) continue;
    const n = parseAmount(m[0]);
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

// --- Totale ----------------------------------------------------------------

// Righe che NON sono mai il totale, anche se contengono "totale".
const TOTAL_EXCLUDE =
  /(sub\s*-?\s*totale|parziale|tot(?:ale)?\.?\s*iva|di\s*cui\s*iva|^iva\b|imponibile|imposta|\baliq|sconto|sconti|risparmi|resto|contant|carta|bancomat|\bpos\b|pagament|elettronic|non\s*fiscale|non\s*riscoss|arrotond|\bpezzi\b|\barticoli\b|\bn\.?\s*pezzi|\bpunti\b|fidelity)/i;

// Righe della tabellina IVA (aliquote): mai candidate, nemmeno nel fallback.
// Esportata per l'estrazione box-based (layout.ts).
export const VAT_LINE = /%|\baliq|imponibile|\bimposta\b/i;

// Parole-chiave del totale, in ordine di PRIORITÀ (alto = più definitivo).
const TOTAL_KEYWORDS: { re: RegExp; prio: number }[] = [
  { re: /(totale\s*complessivo|totale\s*da\s*pagare|tot\.?\s*da\s*pagare|netto\s*a\s*pagare|totale\s*documento|importo\s*pagato|totale\s*fattura)/i, prio: 4 },
  { re: /(totale\s*(?:euro|eur|€)|totale\s*[:€])/i, prio: 3 },
  { re: /(\btotale\b|\btot\.?\b)/i, prio: 2 },
  { re: /(\bimporto\b)/i, prio: 1 },
];

// "TOTALE" con confusioni OCR per-carattere (T0TALE, TDTALE, 7OTALE, TOTAIE…).
// Classi di confusione sui 6 caratteri + ultimo opzionale (TOTAL inglese).
// Richiede ≥3 LETTERE vere nel token: una sequenza di sole cifre (es. "707413")
// combacerebbe con le classi ma non è una parola.
const FUZZY_TOTALE_RE = /\b[t7][o0dq][t7][a4][l1i|!][e3f]?\b/i;

function isFuzzyTotale(line: string): boolean {
  const m = line.match(FUZZY_TOTALE_RE);
  if (!m) return false;
  const letters = m[0].replace(/[^A-Za-z]/g, "");
  return letters.length >= 3;
}

/** Priorità keyword-totale di una riga (0 = esclusa/nessuna). Esportata per
 *  l'estrazione box-based (layout.ts). */
export function totalKeywordPriority(line: string): number {
  if (TOTAL_EXCLUDE.test(line) || VAT_LINE.test(line)) return 0;
  for (const k of TOTAL_KEYWORDS) if (k.re.test(line)) return k.prio;
  // La riga "TOTALE" garbled dall'OCR era la causa del "prezzo a caso": senza
  // keyword si finiva nel fallback max. Recuperala con le confusion-class.
  if (isFuzzyTotale(line)) return 2;
  return 0;
}

// Righe di PAGAMENTO (contante/carta/…): non sono il totale, ma la loro
// ARITMETICA lo conferma o lo ricava: pagato − resto = totale. La cassa non
// mente: è il recupero più affidabile quando la keyword "totale" è illeggibile.
export const PAID_RE =
  /(importo\s*pagato|pagament|contant|cart[ae]|bancomat|pagobancomat|assegn|satispay|elettronic|\bpos\b)/i;
export const CHANGE_RE = /\bresto\b/i;

/** Totale ricavato dalle righe di pagamento: max(pagato) − max(resto).
 *  ponytail: nel pagamento misto (contante+carta) sottostima — ma in quei
 *  casi la riga TOTALE è praticamente sempre presente e vince lei. */
function cashArithmetic(lines: string[]): number | null {
  let paid: number | null = null;
  let change: number | null = null;
  for (const line of lines) {
    if (VAT_LINE.test(line)) continue;
    if (CHANGE_RE.test(line)) {
      const a = amountsOnLine(line).filter((n) => n >= 0);
      if (a.length) change = Math.max(change ?? 0, ...a);
      continue;
    }
    if (PAID_RE.test(line)) {
      const a = amountsOnLine(line).filter((n) => n > 0);
      if (a.length) paid = Math.max(paid ?? 0, ...a);
    }
  }
  if (paid == null) return null;
  const total = Math.round((paid - (change ?? 0)) * 100) / 100;
  return total > 0 ? total : null;
}

/** Estrae il TOTALE dello scontrino. Strategia:
 *  1. righe con keyword "totale" (escluse subtotale/iva/resto/contante e le
 *     righe-aliquota con %), scelte per priorità keyword e poi importo max;
 *  2. incrocio con l'aritmetica di cassa (pagato − resto): conferma la
 *     keyword, la CORREGGE se è debolissima (prio 1) e diverge, la
 *     SOSTITUISCE se manca del tutto;
 *  3. fallback: importo massimo tra le righe "pulite" (no pagamenti, no IVA). */
export function extractTotal(text: string): number | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let best: { prio: number; amount: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const prio = totalKeywordPriority(lines[i]);
    if (prio === 0) continue;
    let amts = amountsOnLine(lines[i]);
    // Importo su una riga SUCCESSIVA (layout a colonne "TOTALE\n…\n12,34", tipico
    // quando l'OCR serializza etichette e prezzi in blocchi separati): salta le
    // righe-aliquota IVA/% e prende la prima riga con un importo, entro 3 righe.
    // Si ferma su un'altra keyword-totale o una riga esclusa (pagamento/resto),
    // per non agganciare il valore sbagliato.
    if (!amts.length) {
      for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
        if (VAT_LINE.test(lines[j])) continue;
        if (totalKeywordPriority(lines[j]) || TOTAL_EXCLUDE.test(lines[j])) break;
        const a = amountsOnLine(lines[j]);
        if (a.length) {
          amts = a;
          break;
        }
      }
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

  const cash = cashArithmetic(lines);
  if (best && cash != null) {
    if (Math.abs(best.amount - cash) <= 0.011) return best.amount; // confermato
    // La cassa corregge SOLO le keyword debolissime ("importo" nudo, prio 1):
    // una riga "TOTALE …" leggibile resta più affidabile di PAID_RE, che può
    // agganciare righe-prodotto tipo "CARTA IGIENICA 3,49".
    return best.prio >= 2 ? best.amount : cash;
  }
  if (best) return best.amount;
  if (cash != null) return cash;

  // Fallback: massimo importo escludendo pagamenti/resto/righe IVA-aliquota.
  const candidates: number[] = [];
  for (const line of lines) {
    if (TOTAL_EXCLUDE.test(line) || VAT_LINE.test(line)) continue;
    candidates.push(...amountsOnLine(line));
  }
  const positive = candidates.filter((n) => n > 0);
  if (positive.length) return Math.max(...positive);

  // Ultima spiaggia: qualunque importo (le % restano comunque escluse).
  const all = amountsOnLine(lines.join(" ")).filter((n) => n > 0);
  return all.length ? Math.max(...all) : null;
}

// --- Data ------------------------------------------------------------------

// Confusioni cifra tipiche dell'OCR (29/O6/25 → 29/06/25).
const OCR_DIGIT_MAP: Record<string, string> = {
  O: "0", o: "0", I: "1", l: "1", "|": "1", S: "5", s: "5", B: "8", Z: "2", z: "2",
};
const DIGITISH = "[0-9OoIl|SsBZz]";
// gg/mm/aa(aa) con separatori / . - e cifre possibilmente "confuse".
const DATE_FUZZY_RE = new RegExp(
  `\\b(${DIGITISH}{1,2})[\\/.\\-](${DIGITISH}{1,2})[\\/.\\-](${DIGITISH}{2,4})\\b`,
  "g"
);
// "11 LUG 2026" / "3 dicembre '25" (mesi testuali, anche abbreviati).
const MONTHS_IT: Record<string, number> = {
  gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6,
  lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12,
};
const DATE_TEXTUAL_RE =
  /\b(\d{1,2})\s*(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-zà-ú]*\s*'?(\d{2,4})\b/gi;

function deOcrDigits(s: string): string {
  return s.replace(/[OoIl|SsBZz]/g, (c) => OCR_DIGIT_MAP[c] ?? c);
}

function isoIfValid(day: number, month: number, year: number): string | null {
  const currentYear = new Date().getFullYear();
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  if (year < 2000 || year > currentYear + 1) return null;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return Number.isNaN(new Date(iso).getTime()) ? null : iso;
}

function isoFromDate(d: Date): string {
  // Componenti LOCALI (vedi parseIsoDate, Fase 6): niente slittamenti di fuso.
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function expandYear(raw: string): number {
  const n = Number(raw);
  return raw.length === 2 ? (n > 70 ? 1900 : 2000) + n : n;
}

/** Estrae la data (yyyy-mm-dd). Strategia:
 *  - raccoglie TUTTI i candidati (numerici con correzione confusioni OCR +
 *    mesi testuali) invece di fermarsi al primo;
 *  - scarta le date future (> domani): sono scadenze promo ("valido fino
 *    al…"), non la data dello scontrino;
 *  - preferisce la data con un ORARIO (hh:mm) sulla stessa riga — gli
 *    scontrini stampano data e ora insieme — poi la più recente;
 *  - fallback: ggmmaa dentro il numero documento fiscale (vedi fiscalDate).
 *  `now` è parametrico solo per i test. */
export function extractDate(text: string, now: Date = new Date()): string | null {
  const isoTomorrow = isoFromDate(new Date(now.getTime() + 86_400_000));
  const candidates: { iso: string; hasTime: boolean }[] = [];

  for (const line of text.split(/\r?\n/)) {
    const hasTime = /\b\d{1,2}:\d{2}\b/.test(line);
    for (const m of line.matchAll(DATE_FUZZY_RE)) {
      let day = Number(deOcrDigits(m[1]));
      const month = Number(deOcrDigits(m[2]));
      const rawYear = deOcrDigits(m[3]);
      let year = expandYear(rawYear);
      // Layout aaaa/mm/gg: se "giorno" implausibile e "anno" ≤ 31, scambia.
      if (day > 31 && year <= 31) {
        const t = day; day = year; year = t;
      }
      let iso = isoIfValid(day, month, year);
      // Anno incollato all'orario dall'OCR ("12/07/2615:08" → anno "2615"):
      // se il 4-cifre è implausibile, riprova con le prime 2 (26 → 2026).
      if (!iso && rawYear.length === 4) {
        iso = isoIfValid(day, month, expandYear(rawYear.slice(0, 2)));
      }
      if (iso) candidates.push({ iso, hasTime });
    }
    for (const m of line.matchAll(DATE_TEXTUAL_RE)) {
      const month = MONTHS_IT[m[2].toLowerCase()];
      const iso = isoIfValid(Number(m[1]), month, expandYear(m[3]));
      if (iso) candidates.push({ iso, hasTime });
    }
  }

  const plausible = candidates.filter((c) => c.iso <= isoTomorrow);
  if (plausible.length) {
    const timed = plausible.filter((c) => c.hasTime);
    const pool = timed.length ? timed : plausible;
    return pool.reduce((a, b) => (b.iso > a.iso ? b : a)).iso;
  }
  return fiscalDate(text, now);
}

// Righe di anagrafica/contatti: i loro numeri NON contengono la data.
const FISCAL_SKIP = /p\.?\s*iva|partita\s*iva|cod\.?\s*fisc|c\.?\s*f\.?[.:\s]|\btel\b|\bfax\b|\bcell\b/i;

/** Data ricavata dal NUMERO DOCUMENTO fiscale (es. Esselunga:
 *  `1036 290625 …` → 29/06/25), quando non c'è una data stampata leggibile.
 *  Cerca un ggmmaa PLAUSIBILE (entro ~13 mesi da oggi: il numero documento
 *  porta la data dello scontrino, non date remote — così P.IVA e telefoni
 *  non generano date inventate) dentro sequenze di ≥10 cifre, spazi inclusi. */
function fiscalDate(text: string, now: Date): string | null {
  const lo = isoFromDate(new Date(now.getTime() - 396 * 86_400_000));
  const hi = isoFromDate(new Date(now.getTime() + 86_400_000));
  for (const line of text.split(/\r?\n/)) {
    if (FISCAL_SKIP.test(line)) continue;
    for (const run of line.match(/\d[\d ]{8,}\d/g) ?? []) {
      const digits = run.replace(/\D/g, "");
      if (digits.length < 10) continue;
      for (let i = 0; i + 6 <= digits.length; i++) {
        const day = Number(digits.slice(i, i + 2));
        const month = Number(digits.slice(i + 2, i + 4));
        const year = 2000 + Number(digits.slice(i + 4, i + 6));
        const iso = isoIfValid(day, month, year);
        if (iso && iso >= lo && iso <= hi) return iso;
      }
    }
  }
  return null;
}

// --- Partita IVA -----------------------------------------------------------

/** Checksum ufficiale della Partita IVA italiana (variante Luhn): somma delle
 *  cifre in posizione dispari + doppio (−9 se >9) delle pari ≡ 0 (mod 10). */
export function isValidPartitaIva(piva: string): boolean {
  if (!/^\d{11}$/.test(piva)) return false;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const d = piva.charCodeAt(i) - 48;
    if (i % 2 === 0) sum += d;
    else {
      const x = d * 2;
      sum += x > 9 ? x - 9 : x;
    }
  }
  return sum % 10 === 0;
}

const PIVA_LABEL_RE =
  /(?:partita\s*iva|p(?:art)?\.?\s*iva|p\.?\s*i\.?\s*v\.?\s*a\.?|vat)[^\d]{0,15}(\d[\d\s.\-]{9,18}\d)/gi;

/** Estrae la P.IVA dell'esercente: prima con label esplicita ("P.IVA …"),
 *  poi come run nudo di 11 cifre — SEMPRE validata col checksum (una cifra
 *  OCR sbagliata → scarto: mai un fingerprint sbagliato). */
export function extractPiva(text: string): string | null {
  for (const m of text.matchAll(PIVA_LABEL_RE)) {
    const digits = m[1].replace(/\D/g, "");
    // Finestra scorrevole: gestisce CF+P.IVA concatenati o cifre extra.
    for (let i = 0; i + 11 <= digits.length; i++) {
      const cand = digits.slice(i, i + 11);
      if (isValidPartitaIva(cand)) return cand;
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (/\btel\b|\bfax\b|\bcell\b/i.test(line)) continue;
    for (const run of line.match(/\d+/g) ?? []) {
      if (run.length === 11 && isValidPartitaIva(run)) return run;
    }
  }
  return null;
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

// --- Totale direttamente dai BOX (Apple Vision) ------------------------------
// Il clustering testuale su foto stropicciate/inclinate può incollare righe
// adiacenti (bug reale: i centesimi "30" di due righe diverse fusi in
// "30,30 €"). Qui si legge come un umano: keyword ("TOTALE", "IN Totale
// EURO"…) → numeri sulla SUA riga fisica (banda ancorata al box della
// keyword) → euro+centesimi uniti solo se adiacenti in X. Un frammento di
// un'altra riga non può entrare.

interface Frag {
  text: string;
  cy: number; // centro verticale
  h: number;
  left: number;
  right: number;
}

// Frammento puramente numerico: parte intera ("9") o centesimi ("30", "• 30").
const INT_FRAG = /^\d{1,4}$/;
const CENTS_FRAG = /^[•·.,]?\s?\d{2}$/;

function toFrags(words: OcrWord[]): Frag[] {
  return words
    .filter((w) => (w.text ?? "").trim().length > 0)
    .map((w) => ({
      text: w.text.trim(),
      cy: w.y + w.h / 2,
      h: w.h,
      left: w.x - w.w / 2,
      right: w.x + w.w / 2,
    }));
}

/** Frammenti sulla STESSA riga fisica di `k`: centri verticali entro il 75%
 *  dell'altezza del frammento PIÙ PICCOLO (col max, su foto con glifi grandi
 *  rispetto al passo-riga, la riga sotto rientrava — è il bug "30,30"). */
function bandOf(all: Frag[], k: Frag): Frag[] {
  return all
    .filter((f) => {
      const tol = Math.max(0.005, 0.75 * Math.min(k.h, f.h));
      return Math.abs(f.cy - k.cy) <= tol;
    })
    .sort((a, b) => a.left - b.left);
}

function rowTextOf(band: Frag[]): string {
  return band.map((f) => f.text).join(" ");
}

/** Importo della riga: importi interi nei frammenti (dalla keyword in poi) +
 *  euro/centesimi spezzati uniti SOLO se consecutivi e adiacenti in X. */
function amountFromBand(band: Frag[], kw: Frag): number | null {
  const cands: number[] = [];
  for (const f of band) {
    if (f !== kw && f.right < kw.left) continue; // tutto a sinistra della keyword
    cands.push(...amountsOnLine(f.text));
  }
  const nums = band.filter(
    (f) => f.left >= kw.left && (INT_FRAG.test(f.text) || CENTS_FRAG.test(f.text))
  );
  for (let i = 0; i + 1 < nums.length; i++) {
    const a = nums[i];
    const b = nums[i + 1];
    if (!INT_FRAG.test(a.text) || !CENTS_FRAG.test(b.text)) continue;
    const gap = b.left - a.right;
    if (gap < -0.005 || gap > 2.5 * Math.max(a.h, b.h)) continue;
    const euros = parseInt(a.text, 10);
    const cents = b.text.replace(/\D/g, "");
    if (cents.length === 2 && euros < 1000) cands.push(euros + Number(cents) / 100);
  }
  const positive = cands.filter((n) => n > 0);
  return positive.length ? Math.max(...positive) : null;
}

/** TOTALE estratto in BOX-SPACE, come legge un umano; incrociato con
 *  l'aritmetica di cassa (pagato − resto) calcolata allo stesso modo. Le
 *  esclusioni (%/IVA/subtotale…) si valutano sull'INTERA riga ricostruita.
 *  null = nessun segnale affidabile (il chiamante usa il fallback testuale). */
export function extractTotalFromWords(words: OcrWord[]): number | null {
  const all = toFrags(words);

  let best: { prio: number; amount: number } | null = null;
  for (const k of all) {
    if (totalKeywordPriority(k.text) === 0) continue;
    const band = bandOf(all, k);
    const prio = totalKeywordPriority(rowTextOf(band));
    if (prio === 0) continue;
    const amount = amountFromBand(band, k);
    if (amount == null) continue;
    if (!best || prio > best.prio || (prio === best.prio && amount > best.amount)) {
      best = { prio, amount };
    }
  }

  let paid: number | null = null;
  let change: number | null = null;
  for (const k of all) {
    const isChange = CHANGE_RE.test(k.text);
    const isPaid = !isChange && PAID_RE.test(k.text);
    if (!isPaid && !isChange) continue;
    const band = bandOf(all, k);
    if (VAT_LINE.test(rowTextOf(band))) continue;
    const amount = amountFromBand(band, k);
    if (amount == null) continue;
    if (isChange) change = Math.max(change ?? 0, amount);
    else paid = Math.max(paid ?? 0, amount);
  }
  const cash =
    paid != null ? Math.round((paid - (change ?? 0)) * 100) / 100 : null;

  if (best && cash != null && cash > 0) {
    if (Math.abs(best.amount - cash) <= 0.011) return best.amount;
    return best.prio >= 2 ? best.amount : cash;
  }
  if (best) return best.amount;
  if (cash != null && cash > 0) return cash;
  return null;
}

/** Parsing completo del testo di uno scontrino. */
export function parseReceipt(text: string): ParsedReceipt {
  return {
    total: extractTotal(text),
    date: extractDate(text),
    vendor: extractVendor(text),
    piva: extractPiva(text),
  };
}
