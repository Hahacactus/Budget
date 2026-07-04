import { NextResponse } from "next/server";
import { getQuotes } from "@/lib/market/twelvedata";
import { nativeCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
  const { searchParams } = new URL(req.url);
  const raw = (searchParams.get("symbols") ?? "").trim();
  const symbols = raw.split(",").map((s) => s.trim()).filter((s) => SYMBOL_RE.test(s));
  if (symbols.length === 0) {
    return NextResponse.json({ quotes: [] }, { headers: cors });
  }
  try {
    const quotes = await getQuotes(symbols);
    return NextResponse.json({ quotes }, { headers: cors });
  } catch {
    return NextResponse.json(
      { error: "fonte dati non disponibile" },
      { status: 502, headers: cors }
    );
  }
}
