import { NextResponse } from "next/server";
import { getQuotes } from "@/lib/market/twelvedata";
import { getQuoteByIsin } from "@/lib/market/justetf";
import { getQuoteByIsinEodhd } from "@/lib/market/eodhd";
import type { Quote } from "@/lib/market/types";
import { nativeCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/i;
const ISIN_JOBS_CAP = 10; // quanti fallback per-ISIN in parallelo (latenza)

interface Item {
  symbol: string;
  isin: string | null;
  currency: string | null;
}

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
  const { searchParams } = new URL(req.url);
  // Formato: `symbols=SYM~ISIN~CCY,SYM2,...` — ISIN e valuta sono opzionali
  // (retro-compatibile col vecchio `symbols=SYM,SYM2`). L'ISIN abilita il
  // fallback prezzi EU: justETF (ETF/ETC) → EODHD search (fondi, quota-free).
  const raw = (searchParams.get("symbols") ?? "").trim();
  const items: Item[] = raw
    .split(",")
    .map((entry) => {
      const [sym = "", isin = "", ccy = ""] = entry.trim().split("~");
      return {
        symbol: sym.trim(),
        isin: ISIN_RE.test(isin.trim()) ? isin.trim().toUpperCase() : null,
        currency: ccy.trim() || null,
      };
    })
    .filter((it) => SYMBOL_RE.test(it.symbol));
  if (items.length === 0) {
    return NextResponse.json({ quotes: [] }, { headers: cors });
  }

  const bySymbol = new Map<string, Quote>();

  // 1) Twelve Data /price batch (USA/crypto/forex) — una sola chiamata.
  try {
    const tdQuotes = await getQuotes(items.map((it) => it.symbol));
    for (const q of tdQuotes) bySymbol.set(q.symbol.toUpperCase(), q);
  } catch {
    /* fonte giù o simboli non TD (es. ISIN dei fondi): si prosegue coi fallback */
  }

  // 2) Fallback per gli item con ISIN rimasti senza prezzo.
  const pending = items
    .filter((it) => it.isin && !bySymbol.has(it.symbol.toUpperCase()))
    .slice(0, ISIN_JOBS_CAP);
  await Promise.allSettled(
    pending.map(async (it) => {
      try {
        const q = await getQuoteByIsin(it.isin as string, it.currency ?? "EUR");
        if (q) {
          bySymbol.set(it.symbol.toUpperCase(), { ...q, symbol: it.symbol });
          return;
        }
      } catch {
        /* best-effort: fonte successiva */
      }
      try {
        const q = await getQuoteByIsinEodhd(it.isin as string);
        if (q) bySymbol.set(it.symbol.toUpperCase(), { ...q, symbol: it.symbol });
      } catch {
        /* best-effort */
      }
    })
  );

  return NextResponse.json(
    { quotes: Array.from(bySymbol.values()) },
    { headers: cors }
  );
}
