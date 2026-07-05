import type { TransactionKind } from "../types";
import { parseReceipt } from "./parse";
import { preprocessImage } from "./preprocess";
import { nativeRecognize } from "./native-ocr";

export interface OcrResult {
  rawText: string;
  amount: number | null;
  date: string | null; // yyyy-mm-dd
  vendor: string | null;
  /** Motore OCR usato: "vision" (Apple, nativo) o "tesseract" (fallback web). */
  engine: "vision" | "tesseract";
}

export type { ParsedReceipt } from "./parse";
export { parseReceipt, extractTotal, extractDate, extractVendor, parseAmount } from "./parse";
export { suggestFromReceipt, type ReceiptSuggestion } from "./suggest";

/**
 * OCR di uno scontrino: pre-elabora l'immagine (grigio+contrasto), riconosce il
 * testo con Tesseract.js (caricato on-demand, `ita+eng`) e lo passa al parser
 * dedicato agli scontrini italiani. I suggerimenti di categoria/fornitore si
 * calcolano a parte con `suggestFromReceipt` (serve lo stato utente).
 */
export async function runOcr(image: Blob | string): Promise<OcrResult> {
  let text: string | null = null;
  let engine: "vision" | "tesseract" = "tesseract";

  // 1) OCR NATIVO (Apple Vision) su iOS: più preciso, offline. null se non
  //    nativo o in errore → si passa a Tesseract.
  if (typeof image === "string") {
    const native = await nativeRecognize(image);
    if (native != null) {
      text = native;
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
  return {
    rawText: text,
    amount: parsed.total,
    date: parsed.date,
    vendor: parsed.vendor,
    engine,
  };
}

/** Euristica entrata/uscita (non usata dal flusso scan, che è sempre "expense"). */
export function inferKind(text: string): TransactionKind {
  return /(stipendio|bonifico in entrata|accredito|rimborso)/i.test(text)
    ? "income"
    : "expense";
}
