import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { withSecureFlag } from "./cookie-options";

/** Cookie di sessione Supabase: `sb-<ref>-auth-token`, eventualmente spezzato
 *  in `.0`, `.1`, … quando la sessione supera la dimensione massima. */
function isAuthCookie(c: { name: string }): boolean {
  return c.name.startsWith("sb-") && c.name.includes("-auth-token");
}

/**
 * Aggiorna la sessione (refresh del token) ad ogni request, e applica la
 * regola "se non autenticato → redirect a /login". È il punto di
 * applicazione dell'auth a livello di rotte.
 *
 * Le rotte SEMPRE accessibili (anche senza login):
 *   - /login                    (la pagina stessa)
 *   - /auth/...                 (eventuali route handler di auth: callback, ecc.)
 *   - asset statici Next         (gestiti dal matcher in src/middleware.ts)
 */
export async function updateSession(request: NextRequest) {
  // Senza le chiavi Supabase NON c'e' nessuna autenticazione cloud da
  // applicare: l'app gira in modalita' localStorage (stessa condizione di
  // `isConfigured()` in storage/supabase.ts, che sceglie LocalRepository).
  // Prima si arrivava lo stesso a createServerClient con due `!` su variabili
  // vuote, e il client lanciava "Your project's URL and Key are required":
  // ogni pagina rispondeva 500, invece del fallback locale documentato.
  // Lasciamo passare: non c'e' sessione da rinfrescare ne' dati remoti da
  // proteggere, i dati vivono nel browser.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, withSecureFlag(options))
          );
        },
      },
    }
  );

  // IMPORTANTE: non aggiungere logica fra createServerClient() e
  // supabase.auth.getUser(). Sennò c'è il rischio che la sessione non venga
  // refreshata correttamente (vedi doc ufficiale @supabase/ssr).
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  // Sessione ROTTA (refresh token revocato/scaduto/non trovato): senza questo
  // blocco il cookie guasto restava, e OGNI richiesta lo ripresentava. Il
  // middleware gira anche sui prefetch di Next: la sidebar ha 12 link, quindi
  // una sola visita generava ~12 tentativi di refresh, tutti falliti, in
  // continuazione. Misurato in produzione: 12,5 richieste/secondo a
  // /token?grant_type=refresh_token, che saturavano il rate limit auth del
  // progetto e bloccavano il login a TUTTI gli utenti, su ogni dispositivo.
  // Cancellando i cookie di sessione la richiesta dopo non ha piu' nulla da
  // rinnovare: l'utente viene mandato al login e il ciclo si spegne.
  if (!user && userError && request.cookies.getAll().some(isAuthCookie)) {
    const url = request.nextUrl.clone();
    url.pathname = request.nextUrl.pathname === "/" ? "/scarica" : "/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    for (const c of request.cookies.getAll()) {
      if (isAuthCookie(c)) redirect.cookies.delete(c.name);
    }
    return redirect;
  }

  const path = request.nextUrl.pathname;
  // SEC: allowlist esplicito di rotte pubbliche, niente prefix-match aperto su
  // /auth/* perché in futuro potrebbero esserci handler che non vogliamo
  // esporre (callback, signup, ecc.). Manteniamo tutto restrittivo:
  // /login, /login/check-email (post-signup confirm), e /auth/signout (POST).
  // /api/auth/signin e /api/auth/signup sono gli endpoint POST per il login e
  // la registrazione via form nativo (password-manager-friendly): devono essere
  // raggiungibili anche senza sessione attiva.
  // Pagine pubbliche di marketing + legali (no auth): la landing di download e
  // i documenti legali devono essere visibili a chiunque, anche da loggati.
  const isPublic =
    path === "/login" ||
    path === "/login/check-email" ||
    path === "/login/confirmed" ||
    path === "/login/reset" ||
    path === "/auth/signout" ||
    path === "/api/auth/signin" ||
    path === "/api/auth/signup" ||
    path === "/scarica" ||
    path === "/privacy" ||
    path === "/cookie" ||
    path === "/termini" ||
    path === "/delete-account" ||
    // Proxy dati di mercato (search/history/quote): SOLO dati pubblici di borsa,
    // nessun dato utente né segreto (la chiave Twelve Data resta server-side).
    // DEVONO essere raggiungibili senza sessione perché l'app NATIVA (Capacitor)
    // li chiama cross-origin senza cookie. La CORS allowlist (src/lib/cors.ts)
    // limita comunque le origin. È l'unico prefix-match, su un namespace
    // read-only controllato.
    path.startsWith("/api/market/");

  // Non autenticato e su rotta privata → manda al login.
  // Eccezione: il dominio nudo "/" porta alla landing pubblica di
  // presentazione (/scarica), così "il link dell'app" mostra il sito a chi
  // non ha ancora un account. Le rotte profonde mantengono ?next= per il
  // redirect post-login.
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    if (path === "/") {
      url.pathname = "/scarica";
      url.search = "";
    } else {
      url.pathname = "/login";
      url.searchParams.set("next", path);
    }
    return NextResponse.redirect(url);
  }

  // Autenticato e già sulla pagina di login → manda alla home.
  // Eccezione /login/reset: il link di recovery CREA una sessione prima che
  // l'utente abbia impostato la nuova password — se lo rimbalzassimo alla
  // home il flusso si spezzerebbe (e vale anche per chi è già loggato).
  if (user && path.startsWith("/login") && path !== "/login/reset") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
