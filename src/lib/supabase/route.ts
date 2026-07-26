import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { withSecureFlag } from "./cookie-options";

/**
 * Client Supabase per le Route Handlers di auth (/api/auth/*).
 *
 * Diversamente da `server.ts` (che usa next/headers, pensato per Server
 * Components dove i cookie sono read-only), qui leghiamo la scrittura dei
 * cookie a una NextResponse ESPLICITA — tipicamente un redirect 303. Così i
 * Set-Cookie della sessione viaggiano in modo affidabile insieme al redirect
 * post-login, garantendo che il middleware veda subito l'utente autenticato
 * sulla richiesta successiva.
 */
export function createRouteClient(request: NextRequest, response: NextResponse) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, withSecureFlag(options))
          );
        },
      },
    }
  );
}
