import { NextResponse } from "next/server";
import { searchSymbols } from "@/lib/market/twelvedata";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 64) {
    return NextResponse.json({ error: "query non valida" }, { status: 400 });
  }
  try {
    const results = await searchSymbols(q);
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: "fonte dati non disponibile" }, { status: 502 });
  }
}
