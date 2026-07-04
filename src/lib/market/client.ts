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

export async function getHistory(symbol: string, range = "1y", interval = "1d"): Promise<HistoryResult | null> {
  const res = await fetch(
    apiUrl(
      `/api/market/history?symbol=${encodeURIComponent(symbol)}&range=${range}&interval=${interval}`
    )
  );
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
