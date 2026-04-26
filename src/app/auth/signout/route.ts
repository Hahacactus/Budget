import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /auth/signout — esegue il signout server-side (rimuove i cookie auth)
 * e redireziona a /login. Più affidabile del solo signOut() client-side
 * perché garantisce che i cookie siano puliti anche su browser strani.
 */
export async function POST(_req: NextRequest) {
  const supabase = createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", _req.url), {
    status: 303, // See Other → forza GET sul redirect
  });
}
