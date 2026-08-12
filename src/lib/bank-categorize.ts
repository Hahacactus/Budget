// =============================================================================
// bank-categorize.ts — dare un fornitore e una categoria a una causale bancaria.
// =============================================================================
// Un estratto conto porta dentro movimenti nudi: data, importo, e una causale
// scritta per il sistema contabile della banca, non per una persona. Restano da
// sistemare a mano uno per uno, che è il motivo per cui importare 300 righe
// serve a poco.
//
// Qui NON si costruisce un secondo motore di indovinelli. Quello c'è già ed è
// `suggestFromReceipt`, che per gli scontrini incrocia memoria delle
// correzioni → storico del fornitore → dizionario delle insegne. Una causale
// bancaria è testo esattamente come lo è uno scontrino: cambia solo che è
// sepolta sotto il gergo della banca.
//
// Quindi tutto il lavoro di questo file è UNO: tirare fuori dalla causale il
// nome del negozio. «PAGAMENTO POS CARTA 1234 DEL 12/03/26 ESSELUNGA MILANO»
// deve diventare «ESSELUNGA», e da lì in poi ci pensa il motore che esiste.
// =============================================================================

import { suggestFromReceipt, type SuggestState } from "./ocr/suggest";
import type { BankRow } from "./bank-csv";

/** Il gergo con cui le banche aprono una causale. Dice CHE TIPO di operazione
 *  è, mai CHI l'ha incassata: è rumore per il nostro scopo, e lasciarlo
 *  dentro fa somigliare fra loro causali di negozi diversi — «PAGAMENTO POS
 *  X» e «PAGAMENTO POS Y» condividono due parole su tre. */
const GERGO = [
  "pagamento pos", "pagamento carta", "pagamento tramite pos", "operazione carta",
  "pag pos", "pag carta", "pos estero", "pos italia", "pos",
  "addebito diretto sdd", "addebito sdd", "addebito preautorizzato", "addebito",
  "accredito bonifico", "accredito", "bonifico a favore di", "bonifico da",
  "bonifico estero", "bonifico", "giroconto", "sepa direct debit",
  "prelievo contante", "prelievo atm", "prelevamento", "prelievo",
  "acquisto carta", "acquisto", "ricarica", "canone", "commissioni", "commissione",
  "spese tenuta conto", "spese", "imposta di bollo", "imposta", "storno",
  "card payment", "direct debit", "bank transfer", "transfer", "withdrawal",
  "payment to", "payment from", "purchase",
];

/** Parole che non identificano un negozio nemmeno quando restano da sole. */
const RUMORE = new Set([
  "del", "di", "da", "a", "al", "il", "la", "lo", "in", "su", "per", "con",
  "carta", "conto", "cc", "iban", "cro", "trn", "cid", "id", "rif", "ref",
  "mandato", "ore", "data", "num", "nr", "n", "eur", "euro", "italia", "italy",
  "the", "to", "from", "of", "on",
]);

/** Ripulisce una causale fino al probabile nome dell'esercente.
 *
 *  L'ordine dei tagli conta: prima le cose STRUTTURATE (date, orari, codici,
 *  numeri di carta), che sono riconoscibili con certezza, poi il gergo, che è
 *  un elenco di parole e potrebbe per sfortuna comparire dentro un nome vero.
 *
 *  Torna `""` quando non resta niente di sensato — ed è la risposta giusta:
 *  «BONIFICO CRO 0123456789» non nomina nessun negozio, e inventarne uno
 *  sarebbe peggio che ammettere di non saperlo. */
export function cleanBankDescription(input: string): string {
  let s = ` ${input.toLowerCase()} `;

  // 1. Roba strutturata: date, orari, IBAN, codici lunghi, numeri di carta.
  s = s.replace(/\b\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}\b/g, " ");
  s = s.replace(/\b\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\b/g, " ");
  s = s.replace(/\b[a-z]{2}\d{2}[a-z0-9]{10,30}\b/g, " ");     // IBAN
  s = s.replace(/\*+\d+/g, " ");                                 // carta *1234
  s = s.replace(/\b[a-z]*\d[a-z0-9]{4,}\b/g, " ");               // codici alfanumerici
  s = s.replace(/\b\d{3,}\b/g, " ");                             // numeri lunghi

  // 2. Il gergo bancario, ovunque si trovi nella causale.
  for (const frase of GERGO) {
    s = s.replace(new RegExp(`\\s${frase.replace(/\s+/g, "\\s+")}\\s`, "g"), " ");
  }

  // 3. Punteggiatura e parole vuote.
  s = s.replace(/[^a-zàèéìòù0-9\s'&.-]/g, " ");
  const parole = s
    .split(/\s+/)
    .filter((w) => w && !RUMORE.has(w) && w.length > 1);

  // 4. Tenere le prime parole: il nome dell'esercente sta in testa a quel che
  //    resta, e la coda è quasi sempre la città o la filiale. Quattro è
  //    abbastanza per «bar della stazione centrale» senza tirarsi dietro mezza
  //    causale.
  return parole.slice(0, 4).join(" ").trim();
}

export interface BankGuess {
  vendorId: string | null;
  vendorName: string | null;
  categoryId: string | null;
  /** Da dove viene la risposta, per poterlo dire nella UI: `memory` = una
   *  correzione già fatta, `history` = i movimenti di quel fornitore,
   *  `rules` = il dizionario delle insegne, `null` = non si sa. */
  source: "memory" | "history" | "rules" | null;
}

/** Indovina fornitore e categoria per ogni riga di un estratto conto.
 *
 *  ⚠️ Memoizzato sulla causale RIPULITA, e non è un'ottimizzazione da niente:
 *  `suggestFromReceipt` scorre lo storico dei movimenti a ogni chiamata, e un
 *  estratto conto annuale ha centinaia di righe su poche decine di negozi. Su
 *  4482 movimenti la differenza è fra qualche decina di scansioni e diverse
 *  centinaia di migliaia. */
export function guessForBankRows(
  rows: readonly BankRow[],
  state: SuggestState
): BankGuess[] {
  const cache = new Map<string, BankGuess>();
  return rows.map((r) => {
    const pulita = cleanBankDescription(r.description);
    const chiave = pulita || r.description.toLowerCase();
    const gia = cache.get(chiave);
    if (gia) return gia;

    const s = suggestFromReceipt(
      // La causale intera resta come `rawText`: il dizionario delle insegne
      // cerca ovunque nel testo, e un'insegna può trovarsi in coda dove la
      // ripulitura non arriva. Il nome ripulito va in `vendor`, che è quello
      // che il motore usa per l'impronta e per il confronto coi fornitori
      // esistenti.
      { rawText: r.description, vendor: pulita || null, piva: null },
      state
    );
    const guess: BankGuess = {
      vendorId: s.vendorId,
      vendorName: s.vendorName,
      categoryId: s.categoryId,
      source: s.source,
    };
    cache.set(chiave, guess);
    return guess;
  });
}
