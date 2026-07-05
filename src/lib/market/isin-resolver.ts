import "server-only";

// Risoluzione ticker → ISIN per i titoli EUROPEI, dove serve l'ISIN per avere
// prezzo/grafico da justETF ma nessuna fonte GRATUITA e keyless lo espone
// (verificato in produzione: Twelve Data non ha l'ISIN, Yahoo blocca gli IP
// datacenter, justETF/OpenFIGI/boerse-frankfurt non offrono un search→ISIN
// keyless raggiungibile da Vercel).
//
// STRATEGIA: EODHD (`https://eodhd.com`) espone l'ISIN nella ricerca e copre le
// borse EU. È OPZIONALE: se `EODHD_API_KEY` non è settata la funzione ritorna
// null (degrada con grazia → l'utente inserisce l'ISIN a mano / cerca per ISIN).
// La risoluzione avviene UNA VOLTA per titolo (alla selezione) e viene cachata,
// perciò anche il piano free EODHD (poche chiamate/giorno) è più che sufficiente.
//
// Per abilitarla: crea un account gratuito su eodhd.com, copia l'API token e
// aggiungi `EODHD_API_KEY=...` in `.env.local` + su Vercel (server-only, MAI
// `NEXT_PUBLIC_`).

const cache = new Map<string, string | null>();

/** ISIN da (symbol[, mic]) via EODHD. `null` se non configurato o non trovato. */
export async function resolveIsin(
  symbol: string,
  mic?: string | null,
  currency?: string | null
): Promise<string | null> {
  const key = process.env.EODHD_API_KEY;
  if (!key) return null;
  const sym = symbol.trim();
  if (!sym) return null;

  const cacheKey = `${sym.toUpperCase()}|${(mic ?? "").toUpperCase()}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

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
    const withIsin = (Array.isArray(arr) ? arr : []).filter((x) => x?.ISIN);
    const up = sym.toUpperCase();
    const cur = (currency ?? "").toUpperCase();
    // Preferenza: stesso ticker + stessa valuta → stesso ticker → primo con ISIN.
    const pick =
      withIsin.find(
        (x) =>
          String(x.Code ?? "").toUpperCase() === up &&
          String(x.Currency ?? "").toUpperCase() === cur
      ) ??
      withIsin.find((x) => String(x.Code ?? "").toUpperCase() === up) ??
      withIsin[0];
    const isin: string | null = pick?.ISIN ?? null;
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
