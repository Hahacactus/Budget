import type { AssetSearchResult, HistoryResult, Quote } from "./types";

export async function searchAssets(q: string): Promise<AssetSearchResult[]> {
  const res = await fetch(`/api/market/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.results ?? [];
}

export async function getHistory(symbol: string, range = "1y", interval = "1d"): Promise<HistoryResult | null> {
  const res = await fetch(
    `/api/market/history?symbol=${encodeURIComponent(symbol)}&range=${range}&interval=${interval}`
  );
  if (!res.ok) return null;
  return res.json();
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  if (!symbols.length) return [];
  const res = await fetch(`/api/market/quote?symbols=${encodeURIComponent(symbols.join(","))}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.quotes ?? [];
}
