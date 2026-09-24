import { parseReceipt, extractTotalFromWords } from "./parse";
import { preprocessImage } from "./preprocess";
import { nativeRecognize, type AiReading } from "./native-ocr";
import type { OcrWord } from "./layout";

export interface OcrResult {
  rawText: string;
  amount: number | null;
  date: string | null; // yyyy-mm-dd
  vendor: string | null;
  /** Partita IVA dell'esercente (checksum verificato) — impronta per
   *  l'apprendimento (vedi suggest.ts). */
  piva: string | null;
  /** Motore OCR usato: "vision" (Apple, nativo) o "tesseract" (fallback web). */
  engine: "vision" | "tesseract";
  /** Lettura di Apple Intelligence, se c'è stata: la aggiunge la pagina di
   *  scansione dopo l'OCR, e `suggestFromReceipt` decide cosa tenerne. */
  ai?: AiReading | null;
}

export type { ParsedReceipt } from "./parse";
export {
  parseReceipt,
  extractTotal,
  extractDate,
  extractVendor,
  extractPiva,
  isValidPartitaIva,
  parseAmount,
} from "./parse";
export {
  suggestFromReceipt,
  receiptFingerprints,
  vendorNameKey,
  type ReceiptSuggestion,
  type MerchantKind,
} from "./suggest";

/** Struttura minima che leggiamo dal risultato Tesseract: le parole con il loro
 *  bounding box in PIXEL. Dichiarata a mano per non dipendere dai tipi interni
 *  della libreria (che cambiano tra versioni). */
interface TessLike {
  words?: Array<{
    text?: string;
    bbox?: { x0: number; y0: number; x1: number; y1: number };
  }>;
}

/** Converte le parole di Tesseract nel formato di OcrWord: x = centro
 *  orizzontale, y = bordo superiore, coordinate 0..1 — lo stesso spazio in cui
 *  lavora il plugin Apple Vision, così `extractTotalFromWords` non distingue
 *  la provenienza.
 *
 *  Nota sulla scala: `Page` di Tesseract NON riporta le dimensioni
 *  dell'immagine, quindi si normalizza sull'estensione massima dei box. Va
 *  bene perché l'estrattore fa solo confronti RELATIVI dentro la stessa riga
 *  (altezze e distanze orizzontali); l'unica costante assoluta è la tolleranza
 *  minima di banda, dominata comunque dall'altezza dei caratteri. */
function tesseractWords(data: TessLike): OcrWord[] | null {
  const words = data.words;
  if (!words?.length) return null;

  let maxX = 0;
  let maxY = 0;
  for (const w of words) {
    if (!w.bbox) continue;
    if (w.bbox.x1 > maxX) maxX = w.bbox.x1;
    if (w.bbox.y1 > maxY) maxY = w.bbox.y1;
  }
  if (!(maxX > 0) || !(maxY > 0)) return null;

  const out: OcrWord[] = [];
  for (const w of words) {
    const text = (w.text ?? "").trim();
    const b = w.bbox;
    if (!text || !b) continue;
    const width = (b.x1 - b.x0) / maxX;
    const height = (b.y1 - b.y0) / maxY;
    if (!(width > 0) || !(height > 0)) continue;
    out.push({
      text,
      x: (b.x0 + b.x1) / 2 / maxX,
      y: b.y0 / maxY,
      w: width,
      h: height,
    });
  }
  return out.length ? out : null;
}

/**
 * OCR di uno scontrino: pre-elabora l'immagine (grigio+contrasto), riconosce il
 * testo — Apple Vision su iOS, Tesseract.js altrove (web e Android) — e lo passa
 * al parser dedicato agli scontrini italiani. In entrambi i casi si usano i
 * bounding box per estrarre il totale dalla riga fisica giusta. I suggerimenti
 * di categoria/fornitore si calcolano a parte con `suggestFromReceipt` (serve
 * lo stato utente).
 */
export async function runOcr(image: Blob | string): Promise<OcrResult> {
  let text: string | null = null;
  let words: OcrWord[] | null = null;
  let engine: "vision" | "tesseract" = "tesseract";

  // 1) OCR NATIVO (Apple Vision) su iOS: più preciso, offline. null se non
  //    nativo o in errore → si passa a Tesseract.
  if (typeof image === "string") {
    const native = await nativeRecognize(image);
    if (native != null) {
      text = native.text;
      words = native.words;
      engine = "vision";
    }
  }

  // 2) Fallback web/ANDROID: Tesseract.js (con pre-elaborazione immagine).
  //    Tesseract fornisce i bounding box PER PAROLA: li normalizziamo nello
  //    stesso formato di Apple Vision così l'estrazione del totale "dai box"
  //    (extractTotalFromWords) funziona anche qui. Senza questo, fuori da iOS
  //    si tornerebbe al solo parsing testuale — quello che aveva prodotto i
  //    totali sbagliati "2026,10" e "30,30".
  if (text == null) {
    const src = typeof image === "string" ? await preprocessImage(image) : image;
    const { default: Tesseract } = await import("tesseract.js");
    const { data } = await Tesseract.recognize(src, "ita+eng");
    text = data.text ?? "";
    engine = "tesseract";
    words = tesseractWords(data);
  }

  const parsed = parseReceipt(text);
  // TOTALE dai BOX quando ci sono: legge i numeri sulla riga FISICA della
  // keyword (come un umano) — immune agli incolli del testo ricostruito.
  const boxTotal = words ? extractTotalFromWords(words) : null;
  return {
    rawText: text,
    amount: boxTotal ?? parsed.total,
    date: parsed.date,
    vendor: parsed.vendor,
    piva: parsed.piva,
    engine,
  };
}

