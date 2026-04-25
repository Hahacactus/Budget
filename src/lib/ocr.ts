import type { TransactionKind } from "./types";

export interface OcrResult {
  rawText: string;
  amount: number | null;
  date: string | null; // yyyy-mm-dd
  vendor: string | null;
}

/**
 * Lightweight heuristic parser for Italian receipts.
 * Uses Tesseract.js dynamically (loaded only on demand) to keep the bundle small.
 */
export async function runOcr(image: Blob | string): Promise<OcrResult> {
  const { default: Tesseract } = await import("tesseract.js");
  const { data } = await Tesseract.recognize(image, "ita+eng", {
    // logger: m => console.debug(m),
  });
  const text = data.text ?? "";
  return {
    rawText: text,
    amount: extractAmount(text),
    date: extractDate(text),
    vendor: extractVendor(text),
  };
}

export function extractAmount(text: string): number | null {
  // Look for "TOTALE", "TOT.", "IMPORTO" lines first
  const lines = text.split(/\n+/).map((l) => l.trim());
  const totalKeyword = /(totale|tot\.|tot|importo|da pagare)/i;

  const candidates: number[] = [];
  for (const line of lines) {
    if (totalKeyword.test(line)) {
      const m = line.match(/-?\d+[.,]\d{2}/g);
      if (m) candidates.push(...m.map(toNumber));
    }
  }
  if (candidates.length) return Math.max(...candidates.filter((n) => n > 0));

  // Fallback: highest "x,yz" looking number on the receipt
  const all = text.match(/\d{1,4}[.,]\d{2}/g);
  if (!all) return null;
  const nums = all.map(toNumber).filter((n) => Number.isFinite(n) && n > 0);
  return nums.length ? Math.max(...nums) : null;
}

export function extractDate(text: string): string | null {
  const re = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/;
  const m = text.match(re);
  if (!m) return null;
  let [, dd, mm, yy] = m;
  if (yy.length === 2) yy = (Number(yy) > 70 ? "19" : "20") + yy;
  const day = dd.padStart(2, "0");
  const month = mm.padStart(2, "0");
  const d = new Date(`${yy}-${month}-${day}`);
  if (Number.isNaN(d.getTime())) return null;
  return `${yy}-${month}-${day}`;
}

export function extractVendor(text: string): string | null {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Vendor name is typically the first ALL-CAPS line at the top of the receipt
  for (const line of lines.slice(0, 5)) {
    const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, "");
    if (letters.length < 4) continue;
    const upper = letters === letters.toUpperCase();
    if (upper) return cleanVendor(line);
  }
  return cleanVendor(lines[0] ?? "") || null;
}

export function inferKind(text: string): TransactionKind {
  return /(stipendio|bonifico in entrata|accredito)/i.test(text)
    ? "income"
    : "expense";
}

function cleanVendor(s: string): string {
  return s
    .replace(/[^A-Za-zÀ-ÿ0-9 &'.\-]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 60);
}

function toNumber(s: string): number {
  // Italian format: "1.234,56" or "12,34"; English fallback: "12.34"
  if (s.includes(",") && s.includes(".")) {
    return parseFloat(s.replace(/\./g, "").replace(",", "."));
  }
  if (s.includes(",")) return parseFloat(s.replace(",", "."));
  return parseFloat(s);
}
