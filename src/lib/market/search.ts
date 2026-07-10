import "server-only";
import type { AssetSearchResult } from "./types";
import { searchSymbols, getQuotes, looksLikeIsin } from "./twelvedata";
import { getQuoteByIsin } from "./justetf";
import { curatedIsin } from "./isin-resolver";
import { searchEodhd, getQuoteByIsinEodhd } from "./eodhd";
import { figiByIsin, guessCurrencyFromIsin } from "./openfigi";

// Composizione della ricerca MULTI-FONTE (nessuna fonte gratuita copre tutto):
//   • Twelve Data  → azioni/ETF (USA + principali borse), crypto, forex
//   • EODHD search → FONDI COMUNI (EUFUND, con NAV inclusa) + altre borse;
//                    quota-free (contatore separato dalla quota giornaliera)
//   • justETF      → prezzo ETF/ETC europei per ISIN
//   • OpenFIGI     → identificazione per ISIN di ciò che resta (obbligazioni,
//                    certificati EuroTLX/SeDeX): niente prezzo, ma il titolo
//                    viene TROVATO e l'utente lo gestisce col prezzo manuale.
// Il prezzo accanto ai risultati è SEMPRE best-effort: un errore di una fonte
// non deve mai rompere la ricerca (Promise.allSettled ovunque).

const PRICE_CAP = 12; // quanti risultati prezzare (limita latenza + rate limit)
const TD_CAP = 10; // spazio garantito ai risultati EODHD (fondi) nel merge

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

  // 1) ISIN → justETF (ETF/ETC EU), poi EODHD (fondi; quota-free) — in
  //    parallelo, saltando chi ha già il prezzo dalla ricerca stessa.
  const isinJobs = capped
    .filter((r) => r.isin && r.price == null)
    .map(async (r) => {
      try {
        const q = await getQuoteByIsin(r.isin as string, r.currency ?? "EUR");
        if (q) {
          r.price = q.price;
          return;
        }
      } catch {
        /* best-effort: prova la fonte successiva */
      }
      try {
        const q = await getQuoteByIsinEodhd(r.isin as string);
        if (q) r.price = q.price;
      } catch {
        /* best-effort */
      }
    });

  // 2) Borse USA → un'unica chiamata batch /price.
  const usSymbols = Array.from(
    new Set(
      capped
        .filter((r) => !r.isin && r.price == null && isUsExchange(r.exchange))
        .map((r) => r.symbol)
    )
  );
  const usJob = (async () => {
    if (!usSymbols.length) return;
    try {
      const quotes = await getQuotes(usSymbols);
      const bySymbol = new Map(quotes.map((q) => [q.symbol.toUpperCase(), q.price]));
      for (const r of capped) {
        if (r.isin || r.price != null || !isUsExchange(r.exchange)) continue;
        const p = bySymbol.get(r.symbol.toUpperCase());
        if (typeof p === "number") r.price = p;
      }
    } catch {
      /* best-effort */
    }
  })();

  await Promise.allSettled([...isinJobs, usJob]);
}

/** Merge TD+EODHD senza duplicati: chiave ISIN quando c'è, sennò simbolo
 *  (nudo e simbolo@borsa). TD per primo (familiare per USA/ETF), poi ciò che
 *  EODHD aggiunge — tipicamente i fondi. Cap totale 15. */
function mergeResults(
  td: AssetSearchResult[],
  eodhd: AssetSearchResult[]
): AssetSearchResult[] {
  const out: AssetSearchResult[] = [];
  const seen = new Set<string>();
  const keysOf = (r: AssetSearchResult): string[] => {
    const keys = [`sym:${r.symbol.toUpperCase()}`];
    if (r.isin) keys.push(`isin:${r.isin}`);
    if (r.exchange) keys.push(`se:${r.symbol.toUpperCase()}@${r.exchange.toUpperCase()}`);
    return keys;
  };
  for (const r of [...td.slice(0, TD_CAP), ...eodhd]) {
    const keys = keysOf(r);
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    out.push(r);
    if (out.length >= 15) break;
  }
  return out;
}

/** Ricerca per ISIN: UN solo risultato, dalla prima fonte che lo conosce.
 *  Catena: Twelve Data → EODHD (fondi) → justETF+OpenFIGI (ETF/ETC) →
 *  OpenFIGI da solo (obbligazioni/certificati: identificato, prezzo manuale). */
async function searchByIsin(isin: string): Promise<AssetSearchResult[]> {
  // 1) Twelve Data (azioni/ETF sulle borse che indicizza).
  try {
    const td = await searchSymbols(isin);
    if (td.length) return td;
  } catch {
    /* fonte giù: prova le successive */
  }

  // 2) EODHD (fondi comuni e altre borse; Code = ISIN per i fondi).
  try {
    const rows = await searchEodhd(isin, 10);
    const exact = rows.filter(
      (r) => (r.isin ?? r.symbol).toUpperCase() === isin
    );
    if (exact.length) {
      // Preferenza alla riga-fondo (EUFUND); sennò la prima.
      const pick =
        exact.find((r) => (r.exchange ?? "").toUpperCase() === "EUFUND") ??
        exact[0];
      return [{ ...pick, isin }];
    }
  } catch {
    /* prova le successive */
  }

  // 3) justETF (ETF/ETC EU che TD non indicizza) + OpenFIGI per il nome.
  //    4) Solo OpenFIGI: obbligazioni/certificati — trovati e aggiungibili,
  //    prezzo/grafico non disponibili dalle fonti gratuite (prezzo manuale).
  const [jeQ, figi] = await Promise.allSettled([
    getQuoteByIsin(isin, "EUR"),
    figiByIsin(isin),
  ]);
  const quote = jeQ.status === "fulfilled" ? jeQ.value : null;
  const identity = figi.status === "fulfilled" ? figi.value : null;
  if (quote || identity) {
    // I ticker FIGI delle obbligazioni contengono spazi ("SOCGEN 0 PERP"):
    // come simbolo usiamo l'ISIN, che è stabile e passa le validazioni.
    const ticker = identity?.ticker ?? "";
    const symbolOk = /^[A-Za-z0-9.\-=^\/:]{1,24}$/.test(ticker);
    return [
      {
        symbol: symbolOk ? ticker : isin,
        name: identity?.name ?? isin,
        type: quote && !identity?.type ? "ETF" : identity?.type ?? null,
        exchange: identity?.exchCode ?? null,
        currency: quote ? "EUR" : guessCurrencyFromIsin(isin),
        isin,
        price: quote?.price ?? null,
      },
    ];
  }
  return [];
}

/** Ricerca titoli con prezzo "sul momento" accanto a ogni risultato. */
export async function searchWithPrices(q: string): Promise<AssetSearchResult[]> {
  const query = q.trim();
  if (!query) return [];

  if (looksLikeIsin(query)) {
    const results = await searchByIsin(query.toUpperCase());
    await enrichPrices(results);
    return results;
  }

  // Nome/simbolo: TD + EODHD in parallelo (una fonte giù non rompe l'altra).
  const [td, eodhd] = await Promise.allSettled([
    searchSymbols(query),
    searchEodhd(query, 10),
  ]);
  const merged = mergeResults(
    td.status === "fulfilled" ? td.value : [],
    eodhd.status === "fulfilled" ? eodhd.value : []
  );
  await enrichPrices(merged);
  return merged;
}
