// =============================================================================
// bank-csv.ts — leggere l'estratto conto di una banca. Puro, senza dipendenze.
// =============================================================================
// L'import "rigido" (`import-strict.ts`) pretende le NOSTRE colonne. Un file
// scaricato dalla banca non le ha e non le avrà mai: ha quelle che la banca ha
// deciso, in una lingua a scelta, con un formato di data a scelta, separate da
// quello che gli pare. Quindi qui non si chiede all'utente di rinominare niente:
// si RICONOSCE il file.
//
// Cosa cambia da una banca all'altra, tutto insieme nello stesso file:
//   · il separatore — `;` in Italia (perché la virgola è decimale), `,` altrove;
//   · righe di preambolo prima della tabella vera (intestatario, IBAN, periodo);
//   · l'importo in UNA colonna con segno, oppure in DUE (dare/avere);
//   · la data in dd/mm/yyyy, yyyy-mm-dd, dd.mm.yy…;
//   · il negativo scritto `-12,00`, `12,00-` o `(12,00)`.
//
// Fuori da qui, di proposito: la CATEGORIA. Un estratto conto non ce l'ha, e
// indovinarla è un lavoro a sé (punto 4 della coda). Qui si porta dentro ciò
// che il file dice davvero — data, descrizione, importo, verso — e nulla che
// il file non dica.
// =============================================================================

import { parseImportAmount } from "./import-amount";

export interface BankRow {
  /** yyyy-mm-dd. */
  date: string;
  /** La causale della banca, ripulita dagli spazi doppi. */
  description: string;
  /** Sempre positivo: il verso lo porta `income`, come nel resto dell'app. */
  amount: number;
  income: boolean;
  /** Numero di riga nel file (1-based), per poter dire all'utente DOVE. */
  line: number;
}

export interface SkippedLine {
  line: number;
  reason: "data illeggibile" | "importo illeggibile" | "importo a zero" | "riga incompleta";
  /** Troncata: serve a far riconoscere la riga all'utente, non a rileggerla. */
  preview: string;
}

export interface BankLayout {
  separator: string;
  /** Riga dell'intestazione nel file (1-based). */
  headerLine: number;
  headers: string[];
  /** Indici di colonna; -1 = assente. */
  dateCol: number;
  descriptionCol: number;
  /** Colonna unica con segno. -1 se la banca usa dare/avere separati. */
  amountCol: number;
  debitCol: number;
  creditCol: number;
  /** "dd/mm/yyyy" · "mm/dd/yyyy" · "yyyy-mm-dd". */
  dateFormat: DateOrder;
  /** Nome della banca, se il tracciato la fa riconoscere. */
  preset: string | null;
}

export interface BankParseResult {
  rows: BankRow[];
  /** Le righe NON importate, con il motivo. Non si scarta niente in silenzio:
   *  chi importa un estratto conto deve poter quadrare i conti col PDF. */
  skipped: SkippedLine[];
  layout: BankLayout | null;
  /** Perché non si è capito niente del file. `null` se è andata bene. */
  error: "file vuoto" | "intestazione non trovata" | "colonne indispensabili non trovate" | null;
}

type DateOrder = "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";

// -----------------------------------------------------------------------------
// Come si chiamano le colonne, secondo le banche
// -----------------------------------------------------------------------------
// Confronto per SOTTOSTRINGA sull'intestazione normalizzata: "Data contabile"
// e "Data operazione" cadono entrambe su "data" senza doverle elencare tutte.
// L'ordine conta — la prima che combacia vince — quindi le voci più specifiche
// stanno prima.

const ALIAS = {
  date: ["data contabile", "data operazione", "data valuta", "completed date", "booking date", "transaction date", "data", "date", "datum"],
  description: ["descrizione", "causale", "operazione", "dettagli", "description", "payee", "beneficiario", "merchant", "reference", "details", "narrative"],
  amount: ["importo", "amount", "ammontare", "valore", "value", "betrag"],
  debit: ["uscite", "dare", "addebiti", "addebito", "paid out", "withdrawal", "debit", "money out"],
  credit: ["entrate", "avere", "accrediti", "accredito", "paid in", "deposit", "credit", "money in"],
} as const;

/** Tracciati riconosciuti per nome. Non cambiano il comportamento — il file si
 *  legge comunque — ma dire «Riconosciuto: Revolut» invece di «file CSV» è la
 *  differenza fra fidarsi e ricontrollare 400 righe a mano. */
const PRESETS: { name: string; needs: string[] }[] = [
  { name: "Revolut", needs: ["started date", "completed date"] },
  { name: "N26", needs: ["payee", "amount (eur)"] },
  { name: "Intesa Sanpaolo", needs: ["data contabile", "dare", "avere"] },
  { name: "Intesa Sanpaolo", needs: ["data valuta", "descrizione", "importo"] },
  { name: "Fineco", needs: ["data operazione", "entrate", "uscite"] },
  { name: "Wise", needs: ["date", "amount", "currency", "merchant"] },
  { name: "PayPal", needs: ["data", "nome", "lordo"] },
];

const norm = (s: string) =>
  s.toLowerCase().replace(/[""']/g, "").replace(/\s+/g, " ").trim();

// -----------------------------------------------------------------------------
// Separatore e righe
// -----------------------------------------------------------------------------

/** Divide una riga CSV rispettando le virgolette: una causale può contenere il
 *  separatore ("PAGAMENTO POS; MILANO") e senza questo la riga si spezzerebbe
 *  in due, spostando l'importo in una colonna sbagliata. Il doppio apice
 *  raddoppiato ("") è un apice letterale, come vuole il formato. */
export function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** Il separatore è quello che produce il maggior numero di colonne in modo
 *  COSTANTE fra le righe. Contare le occorrenze e basta sbaglierebbe su un
 *  file `;` le cui causali sono piene di virgole. */
function sniffSeparator(lines: string[]): string {
  let best = ";";
  let bestScore = -1;
  for (const sep of [";", ",", "\t", "|"]) {
    const counts = lines.slice(0, 20).map((l) => splitCsvLine(l, sep).length);
    const max = Math.max(...counts);
    if (max < 2) continue;
    // Quante righe hanno il numero di colonne più frequente: è la costanza.
    const moda = counts.filter((c) => c === max).length;
    const score = max * 10 + moda;
    if (score > bestScore) { bestScore = score; best = sep; }
  }
  return best;
}

function findColumn(headers: string[], aliases: readonly string[]): number {
  for (const alias of aliases) {
    const i = headers.findIndex((h) => h.includes(alias));
    if (i >= 0) return i;
  }
  return -1;
}

// -----------------------------------------------------------------------------
// Date
// -----------------------------------------------------------------------------

/** dd/mm o mm/dd? È l'ambiguità che non si risolve guardando una riga sola:
 *  01/02 è il 1° febbraio in Europa e il 2 gennaio in America, e nessuna delle
 *  due è "sbagliata" a vederla. Si guarda TUTTA la colonna: se da qualche parte
 *  compare un primo numero sopra 12 il giorno sta davanti; se compare un secondo
 *  numero sopra 12 sta dietro. Senza prove si sceglie l'europeo — è la banca di
 *  chi usa questa app — ma la scelta è dichiarata nel risultato e la si può
 *  correggere. */
function detectDateOrder(samples: string[]): DateOrder {
  if (samples.some((s) => /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s))) return "yyyy-mm-dd";
  let primoSopra12 = false;
  let secondoSopra12 = false;
  for (const s of samples) {
    const m = s.match(/^(\d{1,2})[/.\-](\d{1,2})/);
    if (!m) continue;
    if (Number(m[1]) > 12) primoSopra12 = true;
    if (Number(m[2]) > 12) secondoSopra12 = true;
  }
  if (secondoSopra12 && !primoSopra12) return "mm/dd/yyyy";
  return "dd/mm/yyyy";
}

/** Data della banca → `yyyy-mm-dd`. `null` se non si legge.
 *
 *  ⚠️ Costruita a mano e mai con `new Date(...)`: quel costruttore interpreta
 *  "01/02/2026" secondo il fuso e l'implementazione, e un movimento che scivola
 *  di un giorno finisce nel mese sbagliato senza dare nessun errore. */
export function parseBankDate(input: string, order: DateOrder): string | null {
  const s = input.trim();
  if (!s) return null;
  let y: number, m: number, d: number;
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else {
    const eu = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
    if (!eu) return null;
    const a = Number(eu[1]);
    const b = Number(eu[2]);
    [d, m] = order === "mm/dd/yyyy" ? [b, a] : [a, b];
    y = Number(eu[3]);
    // Anno a due cifre: "26" è 2026, non 1926. Gli estratti conto sono roba
    // recente, e una banca che esporta il secolo scorso non esiste.
    if (y < 100) y += 2000;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  // Il 31 febbraio non esiste: se il giorno trabocca, la data era sbagliata.
  const prova = new Date(Date.UTC(y, m - 1, d));
  if (prova.getUTCMonth() !== m - 1 || prova.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Il verso di un importo scritto dalla banca. Tre notazioni per dire la stessa
 *  cosa: `-12,00`, `12,00-` (mainframe) e `(12,00)` (contabile). */
function isNegative(raw: string): boolean {
  const s = raw.trim();
  return s.startsWith("-") || s.endsWith("-") || (s.startsWith("(") && s.endsWith(")"));
}

/** Toglie la notazione del segno prima di dare il numero a `parseImportAmount`.
 *
 *  ⚠️ Va fatto QUI e non nel parser condiviso: le parentesi contabili e il meno
 *  in coda sono roba da estratti conto, e allargare il parser degli importi le
 *  farebbe accettare anche dai fogli Excel dell'utente, dove `(99)` non
 *  significa niente. Serve perché `parseFloat("(99.00)")` è NaN: la riga
 *  verrebbe scartata come «importo illeggibile» — non un numero sbagliato, ma
 *  un movimento che sparisce. */
function stripSignNotation(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("(") && s.endsWith(")")) s = s.slice(1, -1);
  if (s.endsWith("-")) s = s.slice(0, -1);
  return s.trim();
}

// -----------------------------------------------------------------------------

/** Legge un estratto conto. Non lancia mai: un file incomprensibile torna con
 *  `error` valorizzato, così la UI può dire cosa non ha funzionato invece di
 *  mostrare una schermata rotta. */
export function parseBankCsv(text: string): BankParseResult {
  const vuoto: BankParseResult = { rows: [], skipped: [], layout: null, error: "file vuoto" };
  // Il BOM di Excel finirebbe attaccato alla prima intestazione, che così non
  // combacerebbe mai con nessun alias.
  const pulito = text.replace(/^﻿/, "");
  const lines = pulito.split(/\r\n|\n|\r/);
  const nonVuote = lines.filter((l) => l.trim() !== "");
  if (!nonVuote.length) return vuoto;

  const separator = sniffSeparator(nonVuote);

  // L'intestazione non è per forza la prima riga: gli estratti conto italiani
  // aprono con intestatario, IBAN e periodo. Si cerca la prima riga che nomina
  // una data E un importo (o dare/avere): è la tabella vera.
  let headerLine = -1;
  let headers: string[] = [];
  let dateCol = -1, descriptionCol = -1, amountCol = -1, debitCol = -1, creditCol = -1;
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    if (!lines[i].trim()) continue;
    const cells = splitCsvLine(lines[i], separator).map(norm);
    if (cells.length < 2) continue;
    const d = findColumn(cells, ALIAS.date);
    const a = findColumn(cells, ALIAS.amount);
    const dare = findColumn(cells, ALIAS.debit);
    const avere = findColumn(cells, ALIAS.credit);
    if (d >= 0 && (a >= 0 || dare >= 0 || avere >= 0)) {
      headerLine = i;
      headers = cells;
      dateCol = d;
      descriptionCol = findColumn(cells, ALIAS.description);
      amountCol = a;
      debitCol = dare;
      creditCol = avere;
      break;
    }
  }
  if (headerLine < 0) {
    return { rows: [], skipped: [], layout: null, error: "intestazione non trovata" };
  }
  // Con dare/avere separati la colonna unica non serve; senza nessuna delle
  // due non c'è niente da importare.
  if (amountCol < 0 && debitCol < 0 && creditCol < 0) {
    return { rows: [], skipped: [], layout: null, error: "colonne indispensabili non trovate" };
  }

  const corpo = lines.slice(headerLine + 1);
  const cellsPerLine = corpo.map((l) => (l.trim() ? splitCsvLine(l, separator) : null));

  const dateOrder = detectDateOrder(
    cellsPerLine
      .map((c) => (c && dateCol < c.length ? c[dateCol] : ""))
      .filter(Boolean)
  );

  const preset =
    PRESETS.find((p) => p.needs.every((n) => headers.some((h) => h.includes(n))))?.name ?? null;

  const rows: BankRow[] = [];
  const skipped: SkippedLine[] = [];
  const scarta = (line: number, reason: SkippedLine["reason"], raw: string) =>
    skipped.push({ line, reason, preview: raw.slice(0, 80) });

  cellsPerLine.forEach((cells, idx) => {
    const line = headerLine + 2 + idx; // 1-based, saltata l'intestazione
    if (!cells) return;
    const raw = corpo[idx];
    const at = (i: number) => (i >= 0 && i < cells.length ? cells[i] : "");

    const date = parseBankDate(at(dateCol), dateOrder);
    if (!date) {
      // Le righe di coda («Saldo finale», «Totale movimenti») non hanno una
      // data valida: sono la fine della tabella, non un errore da sbandierare.
      // Si segnalano lo stesso, ma il motivo dice cosa sono.
      scarta(line, cells.length < 2 ? "riga incompleta" : "data illeggibile", raw);
      return;
    }

    let amount: number | null = null;
    let income = false;
    if (amountCol >= 0 && at(amountCol)) {
      amount = parseImportAmount(stripSignNotation(at(amountCol)));
      income = !isNegative(at(amountCol));
    } else {
      // Dare/avere: quella valorizzata decide anche il verso. Se lo sono
      // entrambe vince l'uscita, che è il caso in cui sbagliare costa meno
      // (un'entrata contata come spesa si nota subito, il contrario no).
      const uscita = debitCol >= 0 ? parseImportAmount(stripSignNotation(at(debitCol))) : null;
      const entrata = creditCol >= 0 ? parseImportAmount(stripSignNotation(at(creditCol))) : null;
      if (uscita && uscita > 0) { amount = uscita; income = false; }
      else if (entrata && entrata > 0) { amount = entrata; income = true; }
    }
    if (amount === null) { scarta(line, "importo illeggibile", raw); return; }
    // Le righe informative (giroconti a saldo zero, note) non sono movimenti.
    if (amount === 0) { scarta(line, "importo a zero", raw); return; }

    rows.push({
      date,
      description: at(descriptionCol).replace(/\s+/g, " ").trim(),
      amount,
      income,
      line,
    });
  });

  return {
    rows,
    skipped,
    layout: {
      separator, headerLine: headerLine + 1, headers,
      dateCol, descriptionCol, amountCol, debitCol, creditCol,
      dateFormat: dateOrder, preset,
    },
    error: null,
  };
}
