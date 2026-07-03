import "server-only";
import type { AssetSearchResult, HistoryResult, Quote } from "./types";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const BASE = "https://query1.finance.yahoo.com";

async function yfetch(url: string, revalidate: number): Promise<any> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`yahoo ${res.status}`);
  return res.json();
}

const RANGES = new Set(["1mo", "6mo", "1y", "5y", "max"]);
const INTERVALS = new Set(["1d", "1wk", "1mo"]);

export async function searchSymbols(q: string): Promise<AssetSearchResult[]> {
  const url = `${BASE}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`;
  const json = await yfetch(url, 300);
  const quotes: any[] = json?.quotes ?? [];
  return quotes
    .filter((x) => x.symbol)
    .map((x) => ({
      symbol: String(x.symbol),
      name: String(x.shortname ?? x.longname ?? x.symbol),
      type: x.quoteType ?? null,
      exchange: x.exchDisp ?? x.exchange ?? null,
    }));
}

export async function getHistory(symbol: string, range: string, interval: string): Promise<HistoryResult> {
  const r = RANGES.has(range) ? range : "1y";
  const i = INTERVALS.has(interval) ? interval : "1d";
  const url = `${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${r}&interval=${i}`;
  const json = await yfetch(url, 600);
  const result = json?.chart?.result?.[0];
  const meta = result?.meta ?? {};
  const timestamps: number[] = result?.timestamp ?? [];
  const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close ?? [];
  const series = timestamps
    .map((t, idx) => ({ t, close: closes[idx] as number }))
    .filter((p) => p.close != null && Number.isFinite(p.close));
  return {
    symbol,
    currency: meta.currency ?? null,
    price: meta.regularMarketPrice != null ? Number(meta.regularMarketPrice) : null,
    series,
  };
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  // Il v7 quote richiede crumb/cookie; usiamo il chart endpoint per-simbolo
  // (nessun crumb) e leggiamo meta.regularMarketPrice. Limitiamo il fan-out.
  const capped = symbols.slice(0, 25);
  const out = await Promise.all(
    capped.map(async (sym) => {
      try {
        const h = await getHistory(sym, "1mo", "1d");
        if (h.price == null) return null;
        return { symbol: sym, price: h.price, currency: h.currency };
      } catch {
        return null;
      }
    })
  );
  return out.filter((q): q is Quote => q != null);
}
