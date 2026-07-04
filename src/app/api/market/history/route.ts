import { NextResponse } from "next/server";
import { getHistory } from "@/lib/market/twelvedata";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^\/:]{1,24}$/;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "1y").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();
  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json({ error: "simbolo non valido" }, { status: 400 });
  }
  try {
    const data = await getHistory(symbol, range, interval);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "fonte dati non disponibile" }, { status: 502 });
  }
}
