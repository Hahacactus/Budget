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

// Un ISIN: 2 lettere (paese) + 9 alfanumerici + 1 cifra di controllo.
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

// Suffissi stile Yahoo (SIMBOLO.SUF) → borse Twelve Data (campo `exchange` o
// `mic_code`). Permette di cercare "SLVR.MI" e trovare la quotazione di Milano.
const YAHOO_SUFFIX: Record<string, string[]> = {
  MI: ["MTA", "XMIL"], // Milano (Borsa Italiana)
  L: ["LSE", "XLON"], // Londra
  DE: ["XETR", "GER"], // Xetra
  F: ["FSE", "XFRA"], // Francoforte
  PA: ["Euronext", "XPAR"], // Parigi
  AS: ["Euronext", "XAMS"], // Amsterdam
  BR: ["Euronext", "XBRU"], // Bruxelles
  MC: ["BME", "XMAD"], // Madrid
  SW: ["SIX", "XSWX"], // Svizzera
  VI: ["VSE", "XWBO"], // Vienna
  ST: ["OMX", "XSTO"], // Stoccolma
  TO: ["TSX", "XTSE"], // Toronto
  HK: ["HKEX", "XHKG"], // Hong Kong
  T: ["JPX", "XTKS", "XJPX"], // Tokyo
};

// Per collassare un ISIN a UN risultato: preferenza Borsa Italiana, poi Londra,
// poi Euronext/Xetra, sennò il primo disponibile.
const ISIN_EXCHANGE_PRIORITY = [
  "XMIL", "MTA", "XLON", "LSE", "XPAR", "XAMS", "XETR",
];

export function looksLikeIsin(q: string): boolean {
  return ISIN_RE.test(q.trim().toUpperCase());
}

/** Voce di /symbol_search di Twelve Data (solo i campi che leggiamo). */
interface TdSymbol {
  symbol?: string | null;
  instrument_name?: string | null;
  instrument_type?: string | null;
  exchange?: string | null;
  mic_code?: string | null;
  currency?: string | null;
}

/** Barra di /time_series di Twelve Data (solo i campi che leggiamo). */
interface TdBar {
  datetime: string;
  close: number | string;
}

function matchesExchange(x: TdSymbol, wanted: string[]): boolean {
  const ex = String(x?.exchange ?? "").toUpperCase();
  const mic = String(x?.mic_code ?? "").toUpperCase();
  return wanted.some((w) => {
    const W = w.toUpperCase();
    return ex === W || mic === W;
  });
}

function toResult(x: TdSymbol, isin: string | null): AssetSearchResult {
  return {
    symbol: String(x.symbol),
    name: String(x.instrument_name ?? x.symbol),
    type: x.instrument_type ?? null,
    exchange: x.exchange ?? x.mic_code ?? null,
    currency: x.currency ?? null,
    isin,
  };
}

function dedupCap(data: TdSymbol[], isin: string | null): AssetSearchResult[] {
  const seen = new Set<string>();
  const out: AssetSearchResult[] = [];
  for (const x of data) {
    if (!x?.symbol) continue;
    // Lo stesso ticker compare su più borse: dedup per symbol+exchange.
    const key = `${x.symbol}@${x.exchange ?? x.mic_code ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(toResult(x, isin));
    if (out.length >= 15) break;
  }
  return out;
}

export async function searchSymbols(q: string): Promise<AssetSearchResult[]> {
  const query = q.trim();
  if (!query) return [];

  // 1) ISIN → UN solo risultato (raggruppa le varie borse dello stesso titolo).
  if (looksLikeIsin(query)) {
    const json = await td("/symbol_search", { symbol: query, outputsize: "30" }, 300);
    const data: TdSymbol[] = json?.data ?? [];
    if (!data.length) return [];
    const isin = query.toUpperCase();
    const pick =
      ISIN_EXCHANGE_PRIORITY.map((w) =>
        data.find((x) => matchesExchange(x, [w]))
      ).find(Boolean) ?? data[0];
    return [toResult(pick, isin)];
  }

  // 2) Suffisso stile Yahoo (SIMBOLO.SUF): cerca il simbolo nudo e filtra per la
  //    borsa mappata. Se il filtro azzera i risultati, mostra tutti i match.
  const suf = query.match(/^(.{1,12})\.([A-Za-z]{1,4})$/);
  if (suf && YAHOO_SUFFIX[suf[2].toUpperCase()]) {
    const base = suf[1];
    const wanted = YAHOO_SUFFIX[suf[2].toUpperCase()];
    const json = await td("/symbol_search", { symbol: base, outputsize: "30" }, 300);
    const data: TdSymbol[] = json?.data ?? [];
    const filtered = data.filter((x) => matchesExchange(x, wanted));
    return dedupCap(filtered.length ? filtered : data, null);
  }

  // 3) Ricerca normale per nome o simbolo.
  const json = await td("/symbol_search", { symbol: query, outputsize: "30" }, 300);
  return dedupCap(json?.data ?? [], null);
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
  const values: TdBar[] = json?.values ?? [];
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
