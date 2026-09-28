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
  "/scarica",
  "/privacy",
  "/cookie",
  "/termini",
  "/delete-account",
  "/login/reset",
  "/login/confirmed",
  "/api/account/delete",
]);

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Il proxy dei prezzi solo con gli investimenti accesi: le fonti attuali non
  // permettono di ridistribuire i loro dati (src/lib/features.ts).
  if (OPEN.has(path) || (INVESTMENTS_ENABLED && path.startsWith("/api/market/"))) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = "/scarica";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Fuori: asset statici, icone, `download/` (l'app per Mac e i suoi
  // aggiornamenti) e `.well-known/` (l'apple-app-site-association
  // che i server Apple leggono per aprire i link delle email nell'app).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|robots.txt|icons/|download/|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
