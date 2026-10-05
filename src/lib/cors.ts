// =============================================================================
// cors.ts — CORS per l'app NATIVA (Capacitor) verso le API su Vercel
// =============================================================================
// Oggi non serve: il sito su Cloudflare è statico e non ha API. Resta per il
// proxy dei prezzi degli investimenti (spento, src/app/api/market), che per
// tornare avrà bisogno di una casa nuova (un Worker).
// La shell Capacitor serve il bundle da un'origin locale propria
// (capacitor://localhost su iOS, http(s)://localhost su Android). Le fetch
// verso https://budget-sooty-theta.vercel.app/api/* sono quindi cross-origin:
// senza questi header il WebView blocca la LETTURA delle risposte.
//
// SEC: allowlist esplicita delle sole origin native — mai "*". Le richieste
// same-origin del sito web non hanno bisogno di CORS e non vengono toccate.
// =============================================================================

const ALLOWED_NATIVE_ORIGINS = new Set([
  "capacitor://localhost", // iOS Capacitor
  "ionic://localhost", // legacy iOS scheme
  "http://localhost", // Android Capacitor (default)
  "https://localhost", // Android con androidScheme https
  "http://tauri.localhost", // app per computer (Tauri): Windows
  "tauri://localhost", // app per Mac (Tauri), scaricata dal sito
]);

export function isAllowedNativeOrigin(origin: string | null): boolean {
  return origin != null && ALLOWED_NATIVE_ORIGINS.has(origin);
}

/**
 * Header CORS da includere nella risposta SE la richiesta arriva da una
 * origin nativa allowlistata; altrimenti oggetto vuoto (nessun effetto).
 */
export function nativeCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  if (!isAllowedNativeOrigin(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin as string,
    Vary: "Origin",
  };
}

/**
 * Risposta alla preflight OPTIONS (serve solo alle richieste non-semplici,
 * es. POST con header Authorization). 204 senza body.
 */
export function nativePreflightResponse(req: Request): Response {
  const origin = req.headers.get("origin");
  if (!isAllowedNativeOrigin(origin)) {
    return new Response(null, { status: 204 });
  }
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin as string,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  });
}
