import { NextResponse } from "next/server";
import { searchWithPrices } from "@/lib/market/search";
import { nativeCorsHeaders } from "@/lib/cors";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  // CORS: l'app NATIVA (Capacitor) chiama questa route cross-origin — vedi
  // src/lib/cors.ts. Per il sito web (same-origin) gli header sono vuoti.
  const cors = nativeCorsHeaders(req);
  // Freno anti-abuso: route pubblica che consuma quota di fonti terze.
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl.retryAfter, cors);
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 64) {
    return NextResponse.json(
      { error: "query non valida" },
      { status: 400, headers: cors }
    );
  }
  try {
    const results = await searchWithPrices(q);
    return NextResponse.json({ results }, { headers: cors });
  } catch (e) {
    return NextResponse.json(
      { error: "fonte dati non disponibile" },
      { status: 502, headers: cors }
    );
  }
}
