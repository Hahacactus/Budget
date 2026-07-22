import "server-only";
import type { HistoryPoint, HistoryResult, Quote } from "./types";

// justETF — fonte GRATUITA e senza chiave per ETF/ETC EUROPEI (per ISIN), dove
// Twelve Data free non copre lo storico (le borse EU richiedono il piano Pro).
// Endpoint pubblici usati dal sito justetf.com:
//   /api/etfs/{isin}/quote               → ultima quotazione
//   /api/etfs/{isin}/performance-chart   → serie storica (per intervallo di date)
const JE = "https://www.justetf.com/api/etfs";

/** Errore justETF con la distinzione fondamentale per la logica di fallback:
 *  `notFound` (404 = l'ISIN non è un ETF/ETC justETF → è lecito provare un'altra
 *  fonte) vs transitorio (timeout/5xx/rete → RITENTARE, MAI cadere su una fonte
 *  che dà un prezzo DIVERSO — era il bug "49,91 invece di 42,32"). */
class JustEtfError extends Error {
  notFound: boolean;
  constructor(message: string, notFound: boolean) {
    super(message);
    this.notFound = notFound;
  }
}

async function je(path: string, revalidate: number): Promise<any> {
  let lastErr: unknown;
  // 1 retry: assorbe i blip transitori (timeout/5xx/rete) così non si finisce
  // su una fonte di fallback col prezzo diverso. Il 404 è definitivo (no retry).
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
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
      if (res.status === 404) throw new JustEtfError("justetf 404", true);
      if (!res.ok) throw new JustEtfError(`justetf ${res.status}`, false);
      return await res.json();
    } catch (e) {
      if (e instanceof JustEtfError && e.notFound) throw e; // definitivo
      lastErr = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw lastErr instanceof Error ? lastErr : new JustEtfError("justetf error", false);
}

/** true se l'errore justETF è un 404 (ISIN non-ETF): lecito provare EODHD. Un
 *  errore transitorio invece NON deve far cambiare fonte (prezzo diverso). */
export function isJustEtfNotFound(e: unknown): boolean {
  return e instanceof JustEtfError && e.notFound;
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

/** Ultima quotazione per ISIN (ETF/ETC EU). `null` = ISIN non-ETF o senza
 *  quotazione (il chiamante può provare EODHD). LANCIA su errore TRANSITORIO
 *  (timeout/5xx): in quel caso il chiamante NON deve cambiare fonte, per non
 *  mostrare un prezzo diverso (bug "49,91 al posto di 42,32"). */
export async function getQuoteByIsin(
  isin: string,
  currency = "EUR"
): Promise<Quote | null> {
  let json: any;
  try {
    json = await je(
      `/${encodeURIComponent(isin)}/quote?locale=it&currency=${encodeURIComponent(currency)}`,
      120
    );
  } catch (e) {
    if (isJustEtfNotFound(e)) return null; // 404: non è un ETF justETF → EODHD ok
    throw e; // transitorio: lascia decidere al chiamante (NON cadere su altra fonte)
  }
  const price = Number(json?.latestQuote?.raw);
  if (!Number.isFinite(price)) return null;
  return { symbol: isin, price, currency };
}
