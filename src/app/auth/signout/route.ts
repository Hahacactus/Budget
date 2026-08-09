import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /auth/signout — esegue il signout server-side (rimuove i cookie auth)
 * e redireziona a /login. Più affidabile del solo signOut() client-side
 * perché garantisce che i cookie siano puliti anche su browser strani.
 */
/**
 * GET /auth/signout — NON esegue il logout, rimanda al login.
 *
 * Esiste per non lasciare un 405 in mano al browser: una risposta senza corpo
 * né tipo, Safari la SCARICA come un file di nome «signout» e l'utente pensa
 * che l'app sia rotta (successo il 9 agosto, da un link messo per sbaglio al
 * posto di un form).
 *
 * Il logout resta POST di proposito: in GET basterebbe un `<img src>` su una
 * pagina qualunque per buttare fuori chi la visita.
 */
export async function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}

export async function POST(_req: NextRequest) {
  const supabase = createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", _req.url), {
    status: 303, // See Other → forza GET sul redirect
  });
}
