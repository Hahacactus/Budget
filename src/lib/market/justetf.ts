import "server-only";
import type { HistoryPoint, HistoryResult, Quote } from "./types";

// justETF — fonte GRATUITA e senza chiave per ETF/ETC EUROPEI (per ISIN), dove
// Twelve Data free non copre lo storico (le borse EU richiedono il piano Pro).
// Endpoint pubblici usati dal sito justetf.com:
//   /api/etfs/{isin}/quote               → ultima quotazione
//   /api/etfs/{isin}/performance-chart   → serie storica (per intervallo di date)
const JE = "https://www.justetf.com/api/etfs";

async function je(path: string, revalidate: number): Promise<any> {
  const res = await fetch(`${JE}${path}`, {
    headers: {
      Accept: "application/json",
      // justETF risponde JSON solo a client "browser-like".
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    },
    next: { revalidate },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`justetf ${res.status}`);
  return res.json();
}

function rangeToDays(range: string): number {
  switch (range) {
    case "1mo":
      return 31;
    case "6mo":
      return 186;
    case "1y":
      return 366;
    case "5y":
      return 1830;
    default:
      return 366;
  }
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Punto della performance-chart di justETF (solo i campi che leggiamo). */
interface JePoint {
  date: string;
  value?: { raw?: number | string | null } | null;
}

/** Storico prezzi per ISIN (ETF/ETC EU). Valuta = quella richiesta (default EUR). */
export async function getHistoryByIsin(
  isin: string,
  range: string,
  currency = "EUR"
): Promise<HistoryResult> {
  const to = new Date();
  const from = new Date(to.getTime() - rangeToDays(range) * 86_400_000);
  const params = new URLSearchParams({
    locale: "it",
    currency,
    valuesType: "MARKET_VALUE",
    reduceData: "true",
    includeDividends: "false",
    features: "DIVIDENDS",
    dateFrom: ymd(from),
    dateTo: ymd(to),
  });
  const json = await je(
    `/${encodeURIComponent(isin)}/performance-chart?${params.toString()}`,
    600
  );
  const raw: JePoint[] = json?.series ?? [];
  const series: HistoryPoint[] = raw
    .map((p) => ({
      t: Math.floor(new Date(p?.date).getTime() / 1000),
      close: Number(p?.value?.raw),
    }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.close));
  const latest = Number(json?.latestQuote?.raw);
  const price = Number.isFinite(latest)
    ? latest
    : series.length
      ? series[series.length - 1].close
      : null;
  return { symbol: isin, currency, price, series };
}

/** Ultima quotazione per ISIN (ETF/ETC EU). */
export async function getQuoteByIsin(
  isin: string,
  currency = "EUR"
): Promise<Quote | null> {
  const json = await je(
    `/${encodeURIComponent(isin)}/quote?locale=it&currency=${encodeURIComponent(currency)}`,
    120
  );
  const price = Number(json?.latestQuote?.raw);
  if (!Number.isFinite(price)) return null;
  return { symbol: isin, price, currency };
}
