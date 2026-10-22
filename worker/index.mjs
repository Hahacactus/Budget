// =============================================================================
// worker/index.mjs — il sito budgetbase.it su Cloudflare
// =============================================================================
// I file sono l'export statico di `npm run build:site` (.site-out/); questo
// Worker decide cosa servire, con le stesse regole che su Vercel applicava
// src/middleware.ts. Il Servizio è solo l'app (Termini §1): sul web restano il
// sito pubblico e le due pagine dove atterrano i link delle email. Tutto il
// resto porta alla pagina principale. Niente segreti, niente dati degli utenti:
// l'account si elimina con una funzione del database, non qui.
//
// I file di `_next/static/` non passano di qui (wrangler.jsonc): li serve
// Cloudflare direttamente, senza contare come richieste del Worker.
// =============================================================================

import { pickPublicLocale } from "../src/lib/i18n/public-locale";
import { securityHeaders } from "../security-headers.mjs";

const CANONICAL_HOST = "budgetbase.it";

// Le pagine pubbliche esistono già pronte per lingua (`/it/privacy`,
// `/en/privacy`): l'indirizzo resta senza lingua e qui si sceglie la copia.
const PUBLIC_PAGES = new Set(["/privacy", "/cookie", "/termini", "/delete-account", "/support"]);
const EMAIL_PAGES = new Set(["/login/reset", "/login/confirmed"]);

// File serviti così come sono: icone, immagini del sito, l'app per Mac e i
// suoi aggiornamenti, l'apple-app-site-association (i server Apple lo leggono
// per aprire i link delle email nell'app), robots, sitemap, licenze e la
// chiave di IndexNow. Le pagine dell'app finite nell'export (.html/.txt) no.
const STATIC =
  /^\/(?:icons\/|site\/|download\/|\.well-known\/|_next\/static\/)|^\/(?:sw\.js|robots\.txt|sitemap\.xml|licenses\.txt|[0-9a-f]{32}\.txt)$|^\/[^/]+\.(?:png|jpg|svg|ico)$/;

const AASA = "/.well-known/apple-app-site-association";

// Paesi dove l'app non è distribuita (CLAUDE.md, «Stato»): niente app per Mac
// dal sito. Codici ISO di request.cf.country.
const NO_DOWNLOAD = new Set(["CN", "GB", "RU", "BY", "TR", "SA", "VN", "ID", "CA"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Un indirizzo solo per Google: www e http rimandano per sempre a
    // https://budgetbase.it (in prova locale, su 127.0.0.1, niente).
    if (url.hostname === `www.${CANONICAL_HOST}` || (url.protocol === "http:" && url.hostname === CANONICAL_HOST)) {
      url.protocol = "https:";
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 308);
    }

    const path = url.pathname;
    const pwned = path.match(/^\/api\/pwned\/([0-9A-Fa-f]{5})$/);
    if (pwned) return pwnedRange(pwned[1]);
    if (path.startsWith("/download/") && NO_DOWNLOAD.has(request.cf?.country)) {
      return new Response("BudgetBase is not available in your country.", {
        status: 451,
      });
    }

    // La pagina, o i suoi dati per la navigazione interna di Next: nell'export
    // statico `/privacy` li chiede a `/privacy.txt` e `/` a `/index.txt`.
    const data = path.endsWith(".txt");
    const page = data ? path.slice(0, -4).replace(/^\/index$/, "/") : path;
    const target = pageFile(page, request);
    if (target) {
      const res = await env.ASSETS.fetch(
        new Request(new URL(target + (data ? ".txt" : "") + url.search, url), request)
      );
      // La stessa pagina cambia con la lingua del visitatore.
      return withHeaders(res, path, "Cookie, Accept-Language");
    }

    // Il vecchio indirizzo della pagina principale resta valido.
    if (path === "/scarica") return Response.redirect(new URL("/", url).toString(), 308);
    if (STATIC.test(path)) return withHeaders(await env.ASSETS.fetch(request), path);
    return Response.redirect(new URL("/", url).toString(), 307);
  },
};

/** Controllo delle password violate (src/lib/pwned-password.ts): l'app manda
 *  qui i primi 5 caratteri dell'impronta e il Worker chiede a Have I Been
 *  Pwned. HIBP vede Cloudflare, non il telefono: nessun dato personale. */
async function pwnedRange(prefix) {
  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix.toUpperCase()}`, {
    headers: { "Add-Padding": "true" },
    cf: { cacheTtl: 86400, cacheEverything: true },
  });
  return new Response(res.body, {
    status: res.status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Dati pubblici (le stesse righe per chiunque): li legge anche l'app.
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

/** Il file dell'export che risponde a `path`, o null se il sito non ce l'ha. */
function pageFile(path, request) {
  if (EMAIL_PAGES.has(path)) return path;
  if (path !== "/" && path !== "/en" && !PUBLIC_PAGES.has(path)) return null;
  // `/en` è la pagina principale in inglese: un indirizzo suo per Google.
  const lang =
    path === "/en"
      ? "en"
      : pickPublicLocale(cookie(request, "fv-locale"), request.headers.get("accept-language"));
  return path === "/" || path === "/en" ? `/${lang}/scarica` : `/${lang}${path}`;
}

function cookie(request, name) {
  const all = request.headers.get("cookie") ?? "";
  const hit = all.split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  return hit?.slice(name.length + 1);
}

function withHeaders(res, path, vary) {
  const headers = new Headers(res.headers);
  for (const { key, value } of securityHeaders) headers.set(key, value);
  if (vary) headers.append("Vary", vary);
  if (path === AASA) {
    // Apple pretende application/json: è un file senza estensione.
    headers.set("Content-Type", "application/json");
    headers.set("Cache-Control", "public, max-age=3600");
  }
  if (path === "/sw.js") {
    headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    headers.set("Service-Worker-Allowed", "/");
  }
  // no-transform: Cloudflare non tocca le pagine (niente email «protette» al
  // posto di support@budgetbase.it, niente script aggiunti). Vale qualunque
  // cosa dicano le impostazioni della zona.
  const cache = headers.get("Cache-Control");
  headers.set("Cache-Control", cache ? `${cache}, no-transform` : "no-transform");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
