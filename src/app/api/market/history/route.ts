import { NextResponse } from "next/server";
import { getHistory } from "@/lib/market/twelvedata";
import { getHistoryByIsin, isJustEtfNotFound } from "@/lib/market/justetf";
import { getFundHistoryByIsin } from "@/lib/market/eodhd";
import { nativeCorsHeaders } from "@/lib/cors";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/i;

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
  // Freno anti-abuso: route pubblica che consuma quota di fonti terze.
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl.retryAfter, cors);
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "1y").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();
  const isin = (searchParams.get("isin") ?? "").trim();
  const currency = (searchParams.get("currency") ?? "EUR").trim() || "EUR";
  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json(
      { error: "simbolo non valido" },
      { status: 400, headers: cors }
    );
  }

  let data: Awaited<ReturnType<typeof getHistory>> | null = null;

  if (ISIN_RE.test(isin)) {
    // ISIN → justETF PRIMARIA (ETF/ETC EU), coerente col prezzo dell'indice.
    // NIENTE Twelve Data sul simbolo: su un simbolo ambiguo (es. suffisso ".MI")
    // TD tornava lo storico E IL PREZZO di un ALTRO strumento (49,91) e, siccome
    // rispondeva, justETF (42,32) non veniva mai interrogato — e il grafico,
    // applicando quel prezzo (applyQuotes), lo propagava OVUNQUE. Ecco perché il
    // valore sballava "solo aprendo il grafico". justETF ha 1 retry al suo interno.
    let transient = false;
    try {
      data = await getHistoryByIsin(isin, range, currency);
    } catch (e) {
      // 404 = l'ISIN non è un ETF justETF (fondo) → si prova EODHD/TD. Un errore
      // TRANSITORIO invece NON deve far cambiare fonte (prezzo diverso): si
      // lascia il grafico vuoto per un attimo, mai un 49,91 da fonte secondaria.
      transient = !isJustEtfNotFound(e);
      data = null;
    }
    if ((!data || data.series.length === 0) && !transient) {
      // Fondo comune (`{ISIN}.EUFUND`) via EODHD; poi TD come ultima spiaggia
      // (titolo USA con ISIN valorizzato: giusto lì, non ambiguo).
      try {
        const fund = await getFundHistoryByIsin(isin, range, currency);
        if (fund.series.length > 0) data = fund;
      } catch {
        /* best-effort */
      }
      if (!data || data.series.length === 0) {
        try {
          data = await getHistory(symbol, range, interval);
        } catch {
          /* niente: cade nel ritorno "vuoto" sotto */
        }
      }
    }
  } else {
    // Nessun ISIN → Twelve Data (USA/forex/crypto sul piano free).
    try {
      data = await getHistory(symbol, range, interval);
    } catch {
      data = null;
    }
  }

  // Ritorno graceful: mai 502 se possiamo almeno dire "nessun dato" → la UI
  // mostra il messaggio-guida invece di un errore secco.
  if (!data) {
    return NextResponse.json(
      { symbol, currency: null, price: null, series: [] },
      { headers: cors }
    );
  }
  return NextResponse.json(data, { headers: cors });
}
