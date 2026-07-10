import "server-only";
import type { AssetSearchResult, HistoryPoint, HistoryResult, Quote } from "./types";

// EODHD (https://eodhd.com, `EODHD_API_KEY` server-only) — copre ciò che le
// altre fonti gratuite NON hanno: i FONDI COMUNI europei (exchange virtuale
// "EUFUND", Code = ISIN, NAV inclusa nella ricerca).
//
// Quote e limiti VERIFICATI sul piano free (2026-07-10):
//   • `/api/search`  → NON consuma la quota giornaliera (contatore separato,
//     500/giorno): usabile per ricerca titoli e per i prezzi (previousClose).
//   • `/api/eod`     → consuma la quota (20 chiamate/giorno): usarla SOLO per
//     lo storico grafico, con cache lunga (revalidate 6h) a protezione.
//   • EOD disponibile per USA (`AAPL.US`) e fondi (`{ISIN}.EUFUND`); le borse
//     EU tipo `ENEL.MI` NON sono servite dal piano free ("Ticker Not Found").
const BASE = "https://eodhd.com/api";

function apiKey(): string {
  return process.env.EODHD_API_KEY ?? "";
}

/** Voce di /api/search di EODHD (solo i campi che leggiamo). */
export interface EodhdSearchRow {
  Code?: string | null;
  Exchange?: string | null;
  Name?: string | null;
  Type?: string | null;
  Currency?: string | null;
  ISIN?: string | null;
  previousClose?: number | null;
}

/** Barra di /api/eod di EODHD (solo i campi che leggiamo). */
interface EodhdBar {
  date: string;
  close?: number | null;
  adjusted_close?: number | null;
}

async function searchRaw(q: string, limit: number): Promise<EodhdSearchRow[]> {
  const key = apiKey();
  if (!key) return [];
  const url = `${BASE}/search/${encodeURIComponent(q)}?api_token=${encodeURIComponent(
    key
  )}&fmt=json&limit=${limit}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const arr = await res.json();
  return Array.isArray(arr) ? (arr as EodhdSearchRow[]) : [];
}

/** La ricerca EODHD è "letterale": token come "F." o "G" azzerano i risultati
 *  (verificato: "Amundi F. Global Equity G Eur" → 0; "Amundi F Global Equity
 *  G Eur" → 4, incluso il fondo giusto). Scala di rilassamento:
 *    1) query così com'è;
 *    2) senza punteggiatura nei token;
 *    3) senza i token di 1 carattere. */
function relaxLadder(q: string): string[] {
  const out = [q];
  const noPunct = q.replace(/[.,;:()]/g, " ").replace(/\s+/g, " ").trim();
  if (noPunct && noPunct !== q) out.push(noPunct);
  const noShort = noPunct
    .split(" ")
    .filter((tok) => tok.length > 1)
    .join(" ");
  if (noShort && noShort !== noPunct) out.push(noShort);
  return out;
}

function rowToResult(row: EodhdSearchRow): AssetSearchResult | null {
  const code = String(row.Code ?? "").trim();
  if (!code) return null;
  const isin = row.ISIN ? String(row.ISIN).toUpperCase() : null;
  return {
    // Per i fondi (EUFUND) il Code È l'ISIN: simbolo parlante e stabile.
    symbol: code,
    name: String(row.Name ?? code),
    type: row.Type ?? null,
    exchange: row.Exchange ?? null,
    currency: row.Currency ?? null,
    isin,
    price: typeof row.previousClose === "number" ? row.previousClose : null,
  };
}

/** Ricerca EODHD (quota-free). Complementare a Twelve Data: aggiunge i FONDI
 *  (EUFUND) e le quotazioni con NAV/previousClose già inclusi. */
export async function searchEodhd(q: string, limit = 15): Promise<AssetSearchResult[]> {
  const query = q.trim();
  if (!query || !apiKey()) return [];
  for (const attempt of relaxLadder(query)) {
    try {
      const rows = await searchRaw(attempt, limit);
      if (rows.length) {
        return rows
          .map(rowToResult)
          .filter((r): r is AssetSearchResult => r !== null);
      }
    } catch {
      /* tenta il gradino successivo */
    }
  }
  return [];
}

/** Ultima quotazione per ISIN via /search (quota-free): copre i FONDI dove
 *  justETF non risponde. `null` se EODHD non conosce l'ISIN. */
export async function getQuoteByIsinEodhd(isin: string): Promise<Quote | null> {
  if (!apiKey()) return null;
  try {
    const rows = await searchRaw(isin.trim().toUpperCase(), 5);
    const hit = rows.find(
      (r) =>
        String(r.ISIN ?? r.Code ?? "").toUpperCase() === isin.trim().toUpperCase() &&
        typeof r.previousClose === "number"
    );
    if (!hit) return null;
    return {
      symbol: isin.toUpperCase(),
      price: hit.previousClose as number,
      currency: hit.Currency ?? null,
    };
  } catch {
    return null;
  }
}

function rangeToDays(range: string): number {
  switch (range) {
    case "1mo":
      return 35;
    case "6mo":
      return 190;
    case "1y":
      return 370;
    case "5y":
      return 1835;
    default:
      return 370;
  }
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Storico NAV di un FONDO per ISIN (`{ISIN}.EUFUND`). ⚠️ Consuma la quota
 *  giornaliera EODHD (20/giorno sul free): cache lunga (revalidate 6h) e da
 *  chiamare SOLO come ultimo fallback della catena history. La valuta non è
 *  nel payload: è quella della classe del fondo (= valuta dell'asset). */
export async function getFundHistoryByIsin(
  isin: string,
  range: string,
  currency: string | null
): Promise<HistoryResult> {
  const key = apiKey();
  const sym = isin.trim().toUpperCase();
  if (!key) return { symbol: sym, currency, price: null, series: [] };
  const from = new Date(Date.now() - rangeToDays(range) * 86_400_000);
  const url = `${BASE}/eod/${encodeURIComponent(sym)}.EUFUND?api_token=${encodeURIComponent(
    key
  )}&fmt=json&period=d&from=${ymd(from)}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 21_600 },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return { symbol: sym, currency, price: null, series: [] };
  const json = await res.json();
  const bars: EodhdBar[] = Array.isArray(json) ? json : [];
  const series: HistoryPoint[] = bars
    .map((b) => ({
      t: Math.floor(new Date(b.date).getTime() / 1000),
      close: Number(b.adjusted_close ?? b.close),
    }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.close));
  const price = series.length ? series[series.length - 1].close : null;
  return { symbol: sym, currency, price, series };
}
