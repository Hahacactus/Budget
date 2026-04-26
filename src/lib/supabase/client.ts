"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Client Supabase per Client Components (browser).
 * Usa @supabase/ssr → legge i cookie di sessione e li include nelle richieste,
 * così l'utente loggato è "authenticated" (e le RLS aperte solo a authenticated
 * vedono passare le query). Singleton lazy: una sola istanza per documento.
 */
let _client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (_client) return _client;
  _client = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  return _client;
}
