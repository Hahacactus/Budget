import { NextResponse, type NextRequest } from "next/server";
import { INVESTMENTS_ENABLED } from "@/lib/features";

// Il Servizio è solo l'app (Termini §1): sul web restano il sito pubblico, le
// due pagine dove atterrano i link delle email (se il telefono non apre l'app)
// e le funzioni che l'app chiama. Tutto il resto — web app, login, route di
// accesso — porta alla pagina dell'app. Match esatto, mai prefisso, tranne il
// proxy dei prezzi (sola lettura, nessun dato utente), oggi spento.
//
// Nessuna sessione Supabase qui: sul web non c'è più niente da proteggere con
// i cookie, e `/api/account/delete` si autentica da sé col token dell'app.
// 🔴 Prima quella route non stava nell'elenco: l'app, senza cookie, veniva
// rimandata al login già al preflight CORS, e l'eliminazione falliva.
const OPEN = new Set([
  "/privacy",
  "/cookie",
  "/termini",
  "/delete-account",
  "/login/reset",
  "/login/confirmed",
  "/api/account/delete",
]);

// Il sito ha un indirizzo solo per Google: budgetbase.it. www ci rimanda per
// sempre; il vecchio indirizzo di Vercel resta com'è (lo usano l'app, i link
// delle email e l'AASA) e rimanda a budgetbase.it solo col tag canonical.
const CANONICAL_HOST = "budgetbase.it";
const REDIRECT_HOSTS = new Set(["www.budgetbase.it"]);

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  if (REDIRECT_HOSTS.has(host)) {
    const url = request.nextUrl.clone();
    url.protocol = "https";
    url.host = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

  const path = request.nextUrl.pathname;
  // La pagina principale sta a "/" (e l'inglese a "/en", un indirizzo suo
  // perché Google indicizzi anche quello): stessa pagina, riscritta.
  if (path === "/" || path === "/en") {
    const headers = new Headers(request.headers);
    if (path === "/en") headers.set("x-fv-locale", "en");
    return NextResponse.rewrite(new URL("/scarica", request.url), {
      request: { headers },
    });
  }
  // Il vecchio indirizzo della pagina resta valido per i link già in giro.
  if (path === "/scarica") return redirectHome(request, 308);
  // Il proxy dei prezzi solo con gli investimenti accesi: le fonti attuali non
  // permettono di ridistribuire i loro dati (src/lib/features.ts).
  if (OPEN.has(path) || (INVESTMENTS_ENABLED && path.startsWith("/api/market/"))) {
    return NextResponse.next();
  }
  return redirectHome(request);
}

function redirectHome(request: NextRequest, status?: number) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url, status);
}

export const config = {
  // Fuori: asset statici, icone, `download/` (l'app per Mac e i suoi
  // aggiornamenti), `.well-known/` (l'apple-app-site-association che i server
  // Apple leggono per aprire i link delle email nell'app), robots.txt,
  // sitemap.xml e la chiave di IndexNow (.txt/.xml).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|icons/|download/|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
