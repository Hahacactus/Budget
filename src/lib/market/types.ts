export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: string | null; // instrument_type (Common Stock, ETF, Digital Currency, ...)
  exchange: string | null;
  /** Valuta di quotazione dello strumento (es. "USD", "EUR"). */
  currency: string | null;
  /** ISIN se la ricerca è avvenuta per codice ISIN (o se la fonte lo espone).
   *  Serve al fallback prezzi/grafico EU (justETF) per i titoli europei. */
  isin: string | null;
}

export interface HistoryPoint {
  t: number; // epoch seconds
  close: number;
}

export interface HistoryResult {
  symbol: string;
  currency: string | null;
  price: number | null; // regularMarketPrice
  series: HistoryPoint[];
}

export interface Quote {
  symbol: string;
  price: number;
  currency: string | null;
}
