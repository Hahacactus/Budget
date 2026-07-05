import "server-only";
import type { AssetSearchResult } from "./types";
import { searchSymbols, getQuotes } from "./twelvedata";
import { getQuoteByIsin } from "./justetf";
import { curatedIsin } from "./isin-resolver";

// Composizione della ricerca: simboli da Twelve Data + arricchimento con il
// PREZZO "sul momento" accanto a ogni risultato (richiesta utente: "così uno
// capisce bene se è il suo"). Fonti prezzo, best-effort e cachate a monte:
//   • risultati con ISIN (ricerca per ISIN)     → justETF (EU friendly)
//   • risultati su borse USA (per symbol nudo)  → Twelve Data /price (batch)
//   • titoli EU per ticker senza ISIN           → nessun prezzo qui (serve
//     l'ISIN; la risoluzione avviene alla selezione, vedi isin-resolver.ts)
// Il prezzo è SEMPRE best-effort: un errore non deve rompere la ricerca.

const PRICE_CAP = 12; // quanti risultati prezzare (limita latenza + rate limit)

// Borse USA (Twelve Data /price col symbol nudo ritorna la quotazione USA).
const US_EXCHANGES = new Set([
  "NASDAQ",
  "NYSE",
  "NYSE AMERICAN",
  "NYSE ARCA",
  "AMEX",
  "ARCA",
  "OTC",
  "IEX",
  "BATS",
]);

function isUsExchange(exchange: string | null): boolean {
  return !!exchange && US_EXCHANGES.has(exchange.toUpperCase());
}

async function enrichPrices(results: AssetSearchResult[]): Promise<void> {
  const capped = results.slice(0, PRICE_CAP);

  // 0) ISIN da mappa curata per i risultati EU senza ISIN (gratis, sincrono):
  //    così anche i ticker EU ambigui noti (es. SLVR.MI → WisdomTree Silver)
  //    mostrano il prezzo IN LISTA e arrivano già con l'ISIN alla selezione.
  for (const r of capped) {
    if (!r.isin && !isUsExchange(r.exchange)) {
      const c = curatedIsin(r.symbol, r.exchange);
      if (c) r.isin = c;
    }
  }

  // 1) ISIN → justETF (in parallelo).
  const isinJobs = capped
    .filter((r) => r.isin)
    .map(async (r) => {
      try {
        const q = await getQuoteByIsin(r.isin as string, r.currency ?? "EUR");
        if (q) r.price = q.price;
      } catch {
        /* best-effort */
      }
    });

  // 2) Borse USA → un'unica chiamata batch /price.
  const usSymbols = Array.from(
    new Set(
      capped
        .filter((r) => !r.isin && isUsExchange(r.exchange))
        .map((r) => r.symbol)
    )
  );
  const usJob = (async () => {
    if (!usSymbols.length) return;
    try {
      const quotes = await getQuotes(usSymbols);
      const bySymbol = new Map(quotes.map((q) => [q.symbol.toUpperCase(), q.price]));
      for (const r of capped) {
        if (r.isin || !isUsExchange(r.exchange)) continue;
        const p = bySymbol.get(r.symbol.toUpperCase());
        if (typeof p === "number") r.price = p;
      }
    } catch {
      /* best-effort */
    }
  })();

  await Promise.allSettled([...isinJobs, usJob]);
}

/** Ricerca titoli con prezzo "sul momento" accanto a ogni risultato. */
export async function searchWithPrices(q: string): Promise<AssetSearchResult[]> {
  const results = await searchSymbols(q);
  await enrichPrices(results);
  return results;
}
