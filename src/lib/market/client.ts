import type { AssetSearchResult, HistoryResult, Quote } from "./types";
import { apiUrl } from "@/lib/native";

// Nella build NATIVA (Capacitor) le API routes non esistono nel bundle:
// apiUrl() prefissa il deployment web (la chiave Twelve Data resta server-only
// su Vercel). Sul web resta il path relativo same-origin.

export async function searchAssets(q: string): Promise<AssetSearchResult[]> {
  const res = await fetch(apiUrl(`/api/market/search?q=${encodeURIComponent(q)}`));
  if (!res.ok) return [];
  const json = await res.json();
  return json.results ?? [];
}

export async function getHistory(
  symbol: string,
  range = "1y",
  interval = "1d",
  isin?: string | null,
  currency?: string | null
): Promise<HistoryResult | null> {
  const params = new URLSearchParams({ symbol, range, interval });
  // ISIN + valuta abilitano il fallback justETF (titoli europei) lato server.
  if (isin) params.set("isin", isin);
  if (currency) params.set("currency", currency);
  const res = await fetch(apiUrl(`/api/market/history?${params.toString()}`));
  if (!res.ok) return null;
  return res.json();
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  if (!symbols.length) return [];
  const res = await fetch(
    apiUrl(`/api/market/quote?symbols=${encodeURIComponent(symbols.join(","))}`)
  );
  if (!res.ok) return [];
  const json = await res.json();
  return json.quotes ?? [];
}

/** Risolve l'ISIN di un titolo (per il grafico/prezzo EU) alla selezione.
 *  Ritorna `{ isin: null }` se il resolver automatico non è configurato. */
export async function resolveIsin(
  symbol: string,
  mic?: string | null,
  currency?: string | null
): Promise<{ isin: string | null; price?: number | null }> {
  const params = new URLSearchParams({ symbol });
  if (mic) params.set("mic", mic);
  if (currency) params.set("currency", currency);
  try {
    const res = await fetch(apiUrl(`/api/market/resolve?${params.toString()}`));
    if (!res.ok) return { isin: null };
    return await res.json();
  } catch {
    return { isin: null };
  }
}
