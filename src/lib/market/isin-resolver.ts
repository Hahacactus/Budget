import "server-only";

// Risoluzione ticker → ISIN per i titoli EUROPEI, dove serve l'ISIN per avere
// prezzo/grafico da justETF ma nessuna fonte GRATUITA e keyless lo espone
// (verificato in produzione: Twelve Data non ha l'ISIN, Yahoo blocca gli IP
// datacenter). L'ISIN è la stessa su tutte le borse, quindi basta ricavarlo da
// una qualsiasi quotazione: justETF poi prezza in EUR.
//
// STRATEGIA (in ordine):
//  1) MAPPA CURATA per i casi AMBIGUI (ticker condiviso da più emittenti su borse
//     diverse, es. "SLVR" = Sprott/Global X/WisdomTree): risolti a mano e
//     VERIFICATI col prezzo justETF, così non si indovina il titolo sbagliato.
//  2) EODHD (`https://eodhd.com`, `EODHD_API_KEY` server-only, OPZIONALE): ricava
//     l'ISIN dalla ricerca. Ritorna un ISIN SOLO se il ticker è NON ambiguo
//     (un'unica ISIN distinta tra i match esatti del ticker) — sennò `null`
//     (meglio far incollare l'ISIN che mostrare un titolo sbagliato).
//  3) Se niente di tutto ciò → `null` (degrada: l'utente incolla l'ISIN, o cerca
//     direttamente per ISIN → riempie tutto da solo).
//
// La risoluzione avviene UNA VOLTA per titolo (alla selezione) e viene cachata,
// perciò anche il free tier EODHD (poche call/giorno) è più che sufficiente.

// --- 1) Mappa curata (ticker AMBIGUI EU) ----------------------------------
// Chiave = ticker MAIUSCOLO. Valore = elenco {borse → ISIN}: si sceglie l'ISIN
// la cui lista di borse (mic/exchange, upper) contiene quella richiesta.
// Ogni ISIN è VERIFICATO col prezzo justETF in EUR.
type CuratedEntry = { exchanges: string[]; isin: string };
const CURATED: Record<string, CuratedEntry[]> = {
  // "SLVR": Milano = WisdomTree Silver (GB00B15KY328, ~44.5 EUR); su Xetra è
  // Global X Silver Miners e negli USA è Sprott → per Milano forziamo WisdomTree.
  SLVR: [{ exchanges: ["MTA", "XMIL", "MIL", "MI", "BIT"], isin: "GB00B15KY328" }],
};

/** ISIN da mappa curata (gratis, sincrono, per i ticker EU ambigui). */
export function curatedIsin(symbol: string, mic?: string | null): string | null {
  const entries = CURATED[symbol.trim().toUpperCase()];
  if (!entries) return null;
  const m = (mic ?? "").toUpperCase();
  const hit = entries.find((e) => e.exchanges.includes(m));
  return hit?.isin ?? null;
}

const cache = new Map<string, string | null>();

/** ISIN da (symbol[, mic]). `null` se non risolvibile con sicurezza. */
export async function resolveIsin(
  symbol: string,
  mic?: string | null,
  currency?: string | null
): Promise<string | null> {
  const sym = symbol.trim();
  if (!sym) return null;

  const cacheKey = `${sym.toUpperCase()}|${(mic ?? "").toUpperCase()}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  // 1) Mappa curata (ha la precedenza sui casi ambigui).
  const curated = curatedIsin(sym, mic);
  if (curated) {
    cache.set(cacheKey, curated);
    return curated;
  }

  // 2) EODHD — solo se configurato e NON ambiguo.
  const key = process.env.EODHD_API_KEY;
  if (!key) {
    cache.set(cacheKey, null);
    return null;
  }
  try {
    const url = `https://eodhd.com/api/search/${encodeURIComponent(
      sym
    )}?api_token=${encodeURIComponent(key)}&fmt=json&limit=30`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      cache.set(cacheKey, null);
      return null;
    }
    const arr: any[] = await res.json();
    const up = sym.toUpperCase();
    // Match ESATTI del ticker con ISIN.
    const exact = (Array.isArray(arr) ? arr : []).filter(
      (x) => String(x?.Code ?? "").toUpperCase() === up && x?.ISIN
    );
    const distinct = Array.from(new Set(exact.map((x) => String(x.ISIN))));

    let isin: string | null = null;
    if (distinct.length === 1) {
      // Ticker NON ambiguo (una sola ISIN, magari multi-borsa) → sicuro.
      isin = distinct[0];
    } else if (distinct.length > 1) {
      // Ambiguo: prova a disambiguare per valuta; se resta una sola → ok, sennò
      // null (non indovinare). Copre "ticker EU con listing sia USD che EUR".
      const cur = (currency ?? "").toUpperCase();
      const byCur = Array.from(
        new Set(
          exact
            .filter((x) => String(x.Currency ?? "").toUpperCase() === cur)
            .map((x) => String(x.ISIN))
        )
      );
      isin = byCur.length === 1 ? byCur[0] : null;
    }
    cache.set(cacheKey, isin);
    return isin;
  } catch {
    cache.set(cacheKey, null);
    return null;
  }
}

/** true se il resolver automatico è configurato (EODHD key presente). */
export function isIsinResolverEnabled(): boolean {
  return !!process.env.EODHD_API_KEY;
}
