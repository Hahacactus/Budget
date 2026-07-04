import "server-only";
import type {
  AssetSearchResult,
  HistoryPoint,
  HistoryResult,
  Quote,
} from "./types";

// Twelve Data — fonte dati gratuita e cloud-friendly (a differenza di Yahoo, che
// blocca gli IP datacenter con HTTP 429). La ricerca simboli funziona anche
// SENZA chiave; `price` e `time_series` richiedono TWELVE_DATA_API_KEY (free
// tier: ~800 richieste/giorno, 8/min — con debounce+cache è ampiamente
// sufficiente per uso personale).
const BASE = "https://api.twelvedata.com";

function apiKey(): string {
  return process.env.TWELVE_DATA_API_KEY ?? "";
}

async function td(
  path: string,
  params: Record<string, string>,
  revalidate: number
): Promise<any> {
  const usp = new URLSearchParams(params);
  const key = apiKey();
  if (key) usp.set("apikey", key);
  const res = await fetch(`${BASE}${path}?${usp.toString()}`, {
    headers: { Accept: "application/json" },
    next: { revalidate },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`twelvedata ${res.status}`);
  const json = await res.json();
  // Twelve Data segnala gli errori (rate limit, symbol non valido, chiave
  // mancante) con HTTP 200 + { status: "error", code, message }.
  if (json && json.status === "error") {
    throw new Error(`twelvedata: ${json.message ?? "error"}`);
  }
  return json;
}

export async function searchSymbols(q: string): Promise<AssetSearchResult[]> {
  const json = await td("/symbol_search", { symbol: q, outputsize: "30" }, 300);
  const data: any[] = json?.data ?? [];
  const seen = new Set<string>();
  const out: AssetSearchResult[] = [];
  for (const x of data) {
    if (!x?.symbol) continue;
    // Lo stesso ticker compare su più borse: dedup per symbol+exchange.
    const key = `${x.symbol}@${x.exchange ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      symbol: String(x.symbol),
      name: String(x.instrument_name ?? x.symbol),
      type: x.instrument_type ?? null,
      exchange: x.exchange ?? null,
      currency: x.currency ?? null,
    });
    if (out.length >= 15) break;
  }
  return out;
}

function rangeToOutputsize(range: string): number {
  switch (range) {
    case "1mo":
      return 30;
    case "6mo":
      return 130;
    case "1y":
      return 260;
    case "5y":
      return 1300;
    default:
      return 260;
  }
}

export async function getHistory(
  symbol: string,
  range: string,
  _interval: string
): Promise<HistoryResult> {
  const json = await td(
    "/time_series",
    { symbol, interval: "1day", outputsize: String(rangeToOutputsize(range)) },
    600
  );
  const values: any[] = json?.values ?? [];
  const currency = json?.meta?.currency ?? null;
  // Twelve Data restituisce i valori dal più recente al più vecchio → invertiamo.
  const series: HistoryPoint[] = values
    .map((v) => ({
      t: Math.floor(new Date(v.datetime).getTime() / 1000),
      close: Number(v.close),
    }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.close))
    .reverse();
  const price = series.length ? series[series.length - 1].close : null;
  return { symbol, currency, price, series };
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  const capped = symbols.slice(0, 25);
  if (!capped.length) return [];
  const json = await td("/price", { symbol: capped.join(",") }, 60);
  const out: Quote[] = [];
  if (capped.length === 1) {
    const price = Number(json?.price);
    if (Number.isFinite(price)) {
      out.push({ symbol: capped[0], price, currency: null });
    }
  } else {
    for (const sym of capped) {
      const price = Number(json?.[sym]?.price);
      if (Number.isFinite(price)) out.push({ symbol: sym, price, currency: null });
    }
  }
  return out;
}
