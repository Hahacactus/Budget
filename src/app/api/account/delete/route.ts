import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { createAdminClient } from "@/lib/supabase/admin";

// =============================================================================
// POST /api/account/delete — eliminazione DEFINITIVA dell'account utente.
// =============================================================================
// Requisito App Store (Apple 5.1.1(v)) e Google Play: un'app con registrazione
// deve permettere di eliminare account + dati dall'interno dell'app.
//
// Sicurezza:
//  - elimina SOLO l'account del chiamante: l'uid viene preso dalla SUA sessione
//    (getUser), mai da un parametro → impossibile cancellare altri utenti;
//  - origin-check anti-CSRF (come le route /api/auth/*);
//  - la service_role key vive solo qui (server), mai lato client.
// I dati (accounts/categories/vendors/transactions/budgets) cascano via
// ON DELETE CASCADE su user_id quando si elimina la riga di auth.users.
// =============================================================================

function originAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // alcuni browser omettono Origin su same-origin
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // Costruita prima, così signOut() ci scrive sopra i Set-Cookie che cancellano
  // la sessione.
  const response = NextResponse.json({ ok: true });
  const supabase = createRouteClient(request, response);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    // SUPABASE_SERVICE_ROLE_KEY non configurata sul server.
    return NextResponse.json({ error: "not-configured" }, { status: 501 });
  }

  // Elimina l'utente auth → tutte le sue righe cascano via ON DELETE CASCADE.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return NextResponse.json({ error: "delete-failed" }, { status: 500 });
  }

  // Invalida la sessione localmente (cancella i cookie sulla response). La
  // revoca server-side è inutile: l'utente non esiste più.
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    /* la sessione è comunque invalida */
  }
  return response;
}
