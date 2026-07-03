export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: string | null; // quoteType Yahoo
  exchange: string | null;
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
