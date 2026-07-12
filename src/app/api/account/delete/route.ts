import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isAllowedNativeOrigin,
  nativeCorsHeaders,
  nativePreflightResponse,
} from "@/lib/cors";

// =============================================================================
// POST /api/account/delete — eliminazione DEFINITIVA dell'account utente.
// =============================================================================
// Requisito App Store (Apple 5.1.1(v)) e Google Play: un'app con registrazione
// deve permettere di eliminare account + dati dall'interno dell'app.
//
// Sicurezza:
//  - elimina SOLO l'account del chiamante: l'uid viene preso dalla SUA
//    identità autenticata, mai da un parametro → impossibile cancellare altri;
//  - due modi di autenticarsi:
//      * WEB   → cookie di sessione (come le route /api/auth/*)
//      * NATIVO (Capacitor, cross-origin) → header `Authorization: Bearer
//        <access_token>`; il token viene VALIDATO server-side con
//        admin.auth.getUser(token) (verifica firma+scadenza su Supabase);
//  - origin-check anti-CSRF: same-origin OPPURE origin nativa allowlistata
//    (capacitor://localhost e simili — vedi src/lib/cors.ts);
//  - la service_role key vive solo qui (server), mai lato client.
// I dati (accounts/categories/vendors/transactions/budgets/investimenti)
// cascano via ON DELETE CASCADE su user_id quando si elimina auth.users.
// =============================================================================

function originAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // alcuni browser omettono Origin su same-origin
  if (isAllowedNativeOrigin(origin)) return true; // app nativa Capacitor
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

// Preflight CORS della POST cross-origin con header Authorization (nativo).
export async function OPTIONS(request: NextRequest) {
  return nativePreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const cors = nativeCorsHeaders(request);
  if (!originAllowed(request)) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: cors }
    );
  }

  const admin = createAdminClient();

  // --- Identità del chiamante -----------------------------------------------
  let userId: string | null = null;
  let viaBearer = false;

  const authz = request.headers.get("authorization");
  if (authz?.startsWith("Bearer ")) {
    // App nativa: valida il token lato server (firma + scadenza).
    if (!admin) {
      return NextResponse.json(
        { error: "not-configured" },
        { status: 501, headers: cors }
      );
    }
    const token = authz.slice("Bearer ".length);
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) {
      return NextResponse.json(
        { error: "unauthenticated" },
        { status: 401, headers: cors }
      );
    }
    userId = data.user.id;
    viaBearer = true;
  }

  // Web: sessione nei cookie. Costruita prima la response, così signOut() ci
  // scrive sopra i Set-Cookie che cancellano la sessione.
  const response = NextResponse.json({ ok: true }, { headers: cors });
  const supabase = createRouteClient(request, response);

  if (!userId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "unauthenticated" },
        { status: 401, headers: cors }
      );
    }
    userId = user.id;
  }

  if (!admin) {
    // SUPABASE_SERVICE_ROLE_KEY non configurata sul server.
    return NextResponse.json(
      { error: "not-configured" },
      { status: 501, headers: cors }
    );
  }

  // Le immagini scontrino vivono su Storage (bucket "receipts", cartella
  // <uid>/): il CASCADE sulle tabelle non le tocca, vanno rimosse qui.
  // PRIMA del deleteUser (dopo, non sapremmo più di chi sono) e best-effort:
  // un file orfano non deve bloccare l'eliminazione dell'account.
  try {
    for (;;) {
      const { data } = await admin.storage
        .from("receipts")
        .list(userId, { limit: 100 });
      if (!data?.length) break;
      await admin.storage
        .from("receipts")
        .remove(data.map((o) => `${userId}/${o.name}`));
      if (data.length < 100) break;
    }
  } catch {
    /* best-effort */
  }

  // Elimina l'utente auth → tutte le sue righe cascano via ON DELETE CASCADE.
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json(
      { error: "delete-failed" },
      { status: 500, headers: cors }
    );
  }

  // Invalida la sessione cookie locale (solo percorso web: nel nativo la
  // sessione vive in Capacitor Preferences e la pulisce il client).
  if (!viaBearer) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      /* la sessione è comunque invalida */
    }
  }
  return response;
}
