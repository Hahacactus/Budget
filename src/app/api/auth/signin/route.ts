import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { safeNext } from "@/lib/safe-redirect";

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
  if (m.includes("invalid login")) return "invalid";
  if (m.includes("email not confirmed")) return "unconfirmed";
  if (m.includes("rate limit") || m.includes("too many")) return "ratelimit";
  return "unknown";
}

function redirectToLogin(
  request: NextRequest,
  opts: { error: string; email?: string; next: string }
): NextResponse {
  const url = new URL("/login", request.nextUrl.origin);
  url.searchParams.set("error", opts.error);
  url.searchParams.set("mode", "signin");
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
  // Tetti di lunghezza (whitelist di forma): 254 = massimo di un indirizzo email
  // per RFC 5321; 200 sulla password è ben oltre qualunque passphrase reale
  // (bcrypt considera comunque solo i primi 72 byte). Serve a non far arrivare
  // payload enormi alla verifica: input fuori misura sono per definizione
  // illegittimi, quindi si fermano qui.
  if (email.length > 254 || password.length > 200) {
    return redirectToLogin(request, { error: "invalid", email: "", next });
  }

  // Risposta di successo costruita PRIMA, così il client Supabase ci scrive
  // sopra i cookie di sessione (Set-Cookie sul redirect 303).
  const successResponse = NextResponse.redirect(
    new URL(next, request.nextUrl.origin),
    { status: 303 }
  );

  const supabase = createRouteClient(request, successResponse);
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return redirectToLogin(request, {
      error: classify(error.message),
      email,
      next,
    });
  }

  return successResponse;
}
