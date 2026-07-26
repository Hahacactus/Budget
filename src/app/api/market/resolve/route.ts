import { NextResponse } from "next/server";
import { resolveIsin } from "@/lib/market/isin-resolver";
import { getQuoteByIsin } from "@/lib/market/justetf";
import { nativeCorsHeaders } from "@/lib/cors";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;

// Risoluzione ticker → ISIN alla SELEZIONE di un titolo europeo (una volta per
// titolo), così il grafico/prezzo justETF parte da solo senza inserire l'ISIN a
// mano. Se il resolver non è configurato (nessuna EODHD_API_KEY) ritorna
// { isin: null } e la UI mostra il campo ISIN manuale. Solo dati pubblici.
export async function GET(req: Request) {
  const cors = nativeCorsHeaders(req);
  // Freno anti-abuso: route pubblica che consuma quota di fonti terze.
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl.retryAfter, cors);
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const mic = (searchParams.get("mic") ?? "").trim() || null;
  const currency = (searchParams.get("currency") ?? "").trim() || null;
  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json(
      { error: "simbolo non valido" },
      { status: 400, headers: cors }
    );
  }
  try {
    const isin = await resolveIsin(symbol, mic, currency);
    if (!isin) {
      return NextResponse.json({ isin: null }, { headers: cors });
    }
    // Prezzo "sul momento" via justETF (best-effort).
    let price: number | null = null;
    try {
      const q = await getQuoteByIsin(isin, currency ?? "EUR");
      price = q?.price ?? null;
    } catch {
      /* best-effort */
    }
    return NextResponse.json({ isin, price, currency }, { headers: cors });
  } catch {
    return NextResponse.json({ isin: null }, { headers: cors });
  }
}
