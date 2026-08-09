import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { safeNext } from "@/lib/safe-redirect";
import { isPasswordPwned, MIN_PASSWORD_LENGTH } from "@/lib/pwned-password";

/** Origin check anti-CSRF: se l'header Origin è presente DEVE combaciare con
 *  l'host della richiesta. Safari può omettere Origin su submit same-origin →
 *  in tal caso (assente) lasciamo passare. Blocca i POST cross-site. */
function originAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

function classify(message: string): string {
  const m = message.toLowerCase();
  if (
    m.includes("already registered") ||
    m.includes("already exists") ||
    m.includes("user already")
  )
    return "exists";
  if (m.includes("email rate limit")) return "emailratelimit";
  if (m.includes("password")) return "weak";
  if (m.includes("rate limit") || m.includes("too many")) return "ratelimit";
  return "unknown";
}

function redirectToLogin(
  request: NextRequest,
  opts: { error: string; email?: string; next: string }
): NextResponse {
  const url = new URL("/login", request.nextUrl.origin);
  url.searchParams.set("error", opts.error);
  url.searchParams.set("mode", "signup");
  if (opts.email) url.searchParams.set("email", opts.email);
  if (opts.next !== "/") url.searchParams.set("next", opts.next);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const formData = await request.formData();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/"));

  if (!email || !password) {
    return redirectToLogin(request, { error: "missing", email, next });
  }
  // Tetti di lunghezza (vedi la route signin): 254 per l'email (RFC 5321), 200
  // per la password. Input fuori misura sono illegittimi per definizione.
  if (email.length > 254 || password.length > 200) {
    return redirectToLogin(request, { error: "invalid", email: "", next });
  }
  // Lunghezza minima (MIN_PASSWORD_LENGTH): più severa del default Supabase per ridurre brute-force
  // sul signup pubblico. Validazione anche lato client (native minLength).
  if (password.length < MIN_PASSWORD_LENGTH) {
    return redirectToLogin(request, { error: "weak", email, next });
  }
  // Password già comparse in violazioni note: sono le prime provate in un
  // attacco a dizionario: la sola lunghezza non basta a renderle sicure.
  // Sostituisce la protezione equivalente di Supabase (solo piano Pro).
  // Non blocca se il servizio è irraggiungibile — vedi lib/pwned-password.ts.
  if (await isPasswordPwned(password)) {
    return redirectToLogin(request, { error: "pwned", email, next });
  }

  const origin = request.nextUrl.origin;
  const successResponse = NextResponse.redirect(new URL(next, origin), {
    status: 303,
  });

  const supabase = createRouteClient(request, successResponse);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Il link di conferma NON deve atterrare sul sito marketing: porta a una
      // pagina "Email confermata" che rimanda al login (o apre l'app).
      emailRedirectTo: `${origin}/login/confirmed`,
    },
  });

  if (error) {
    return redirectToLogin(request, {
      error: classify(error.message),
      email,
      next,
    });
  }

  // Email confirmation ON → nessuna sessione: l'utente deve cliccare il link.
  // Navighiamo a /login/check-email (URL diverso → il password manager
  // riconosce la submit andata a buon fine e offre di salvare la password).
  if (!data.session) {
    const checkUrl = new URL("/login/check-email", origin);
    checkUrl.searchParams.set("email", email);
    return NextResponse.redirect(checkUrl, { status: 303 });
  }

  // Email confirmation OFF → sessione già attiva, cookie settati sul redirect.
  return successResponse;
}
