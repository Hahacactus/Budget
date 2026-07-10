import { NextResponse } from "next/server";
import { getHistory } from "@/lib/market/twelvedata";
import { getHistoryByIsin } from "@/lib/market/justetf";
import { getFundHistoryByIsin } from "@/lib/market/eodhd";
import { nativeCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/i;

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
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

  // 1) Twelve Data (USA/forex/crypto sul piano free).
  let data: Awaited<ReturnType<typeof getHistory>> | null = null;
  try {
    data = await getHistory(symbol, range, interval);
  } catch {
    data = null;
  }

  // 2) Fallback justETF per ISIN (ETF/ETC europei, dove TD free non ha storico).
  if ((!data || data.series.length === 0) && ISIN_RE.test(isin)) {
    try {
      data = await getHistoryByIsin(isin, range, currency);
    } catch {
      /* niente: si prova la fonte successiva */
    }
  }

  // 3) Fallback EODHD per ISIN: FONDI COMUNI (`{ISIN}.EUFUND`), che né TD né
  //    justETF coprono. Cache 6h nel modulo (consuma la quota giornaliera).
  if ((!data || data.series.length === 0) && ISIN_RE.test(isin)) {
    try {
      data = await getFundHistoryByIsin(isin, range, currency);
    } catch {
      /* niente: cade nel ritorno "vuoto" sotto */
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
