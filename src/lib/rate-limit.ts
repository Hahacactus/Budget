// =============================================================================
// rate-limit.ts — freno per abuso sulle route PUBBLICHE
// =============================================================================
// Le route /api/market/* sono volutamente senza sessione (l'app nativa le chiama
// cross-origin senza cookie). Senza un freno, chiunque conosca l'URL può
// martellarle e bruciare la quota giornaliera delle fonti dati di terze parti
// (EODHD: 20 chiamate/giorno sullo storico) — la sezione Investimenti resta
// senza prezzi né grafici per l'utente vero. È un problema di DISPONIBILITÀ,
// non di riservatezza: nessun dato personale passa da queste route.
//
// LIMITE NOTO (dichiarato apposta): su Vercel ogni istanza serverless ha la sua
// memoria, quindi il conteggio non è globale e un attaccante distribuito lo
// aggira. Alza comunque molto il costo del caso realistico (flood da un client)
// senza aggiungere infrastruttura. Se un giorno servisse un limite forte, la
// strada è un contatore condiviso (Upstash/Redis) con la stessa interfaccia.
// =============================================================================

const WINDOW_MS = 60_000; // finestra di 1 minuto
const DEFAULT_MAX = 60; // richieste per IP per finestra
const MAX_KEYS = 5_000; // tetto alla mappa: la difesa non deve diventare il DoS

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** IP del chiamante secondo gli header del proxy Vercel. In assenza (dev
 *  locale) si usa una chiave costante: il limite diventa globale, va bene. */
function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "local";
}

/** Pulizia opportunistica delle finestre scadute: evita che la mappa cresca
 *  senza limite sotto flood da molti IP (sarebbe un autogol). */
function sweep(now: number): void {
  if (buckets.size < MAX_KEYS) return;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  // Se dopo la pulizia è ancora piena, si riparte: preferibile a consumare RAM.
  if (buckets.size >= MAX_KEYS) buckets.clear();
}

export interface RateLimitResult {
  ok: boolean;
  /** Secondi da attendere prima di riprovare (solo quando ok = false). */
  retryAfter: number;
}

export function rateLimit(req: Request, max = DEFAULT_MAX): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const key = clientKey(req);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true, retryAfter: 0 };
  }
  b.count += 1;
  if (b.count > max) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfter: 0 };
}

/** Risposta 429 pronta, con Retry-After (e gli header CORS del chiamante). */
export function tooManyRequests(
  retryAfter: number,
  cors: Record<string, string>
): Response {
  return new Response(JSON.stringify({ error: "troppe richieste" }), {
    status: 429,
    headers: {
      ...cors,
      "content-type": "application/json",
      "retry-after": String(retryAfter),
    },
  });
}
