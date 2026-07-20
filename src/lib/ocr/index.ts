import { parseReceipt, extractTotalFromWords } from "./parse";
import { preprocessImage } from "./preprocess";
import { nativeRecognize } from "./native-ocr";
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

/**
 * OCR di uno scontrino: pre-elabora l'immagine (grigio+contrasto), riconosce il
 * testo con Tesseract.js (caricato on-demand, `ita+eng`) e lo passa al parser
 * dedicato agli scontrini italiani. I suggerimenti di categoria/fornitore si
 * calcolano a parte con `suggestFromReceipt` (serve lo stato utente).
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

  // 2) Fallback web/nativo: Tesseract.js (con pre-elaborazione immagine).
  if (text == null) {
    const src = typeof image === "string" ? await preprocessImage(image) : image;
    const { default: Tesseract } = await import("tesseract.js");
    const { data } = await Tesseract.recognize(src, "ita+eng");
    text = data.text ?? "";
    engine = "tesseract";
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

