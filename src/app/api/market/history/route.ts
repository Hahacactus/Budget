import { NextResponse } from "next/server";
import { getHistory } from "@/lib/market/twelvedata";
import { nativeCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "1y").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();
  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json(
      { error: "simbolo non valido" },
      { status: 400, headers: cors }
    );
  }
  try {
    const data = await getHistory(symbol, range, interval);
    return NextResponse.json(data, { headers: cors });
  } catch {
    return NextResponse.json(
      { error: "fonte dati non disponibile" },
      { status: 502, headers: cors }
    );
  }
}
