"use client";

import { createBrowserClient } from "@supabase/ssr";
import {
  createClient as createSupabaseJsClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { Preferences } from "@capacitor/preferences";
import { isNative } from "@/lib/native";

/**
 * Client Supabase per Client Components (browser). Singleton lazy.
 *
 * WEB — @supabase/ssr `createBrowserClient`: sessione nei cookie, condivisa
 * col middleware/SSR (l'utente è "authenticated" per le RLS).
 *
 * NATIVO (Capacitor) — supabase-js puro con storage custom su Capacitor
 * Preferences (UserDefaults iOS): DUREVOLE, sopravvive a riavvii e agli
 * spurghi che iOS può fare sullo storage del WebView (i cookie su scheme
 * custom capacitor:// sono inaffidabili). Le RLS funzionano lo stesso: il
 * token viaggia nell'header Authorization, niente cookie né middleware.
 */
let _client: SupabaseClient | null = null;

export function createClient(): SupabaseClient {
  if (_client) return _client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  if (isNative()) {
    _client = createSupabaseJsClient(url, anon, {
      auth: {
        storage: {
          getItem: async (key: string) =>
            (await Preferences.get({ key })).value,
          setItem: async (key: string, value: string) => {
            await Preferences.set({ key, value });
          },
          removeItem: async (key: string) => {
            await Preferences.remove({ key });
          },
        },
        persistSession: true,
        autoRefreshToken: true,
        // Niente magic-link/OAuth callback nel nativo: nessun token nell'URL.
        detectSessionInUrl: false,
      },
    });
  } else {
    // Sul web la sessione serve solo alle pagine dove atterrano i link delle
    // email (reimpostazione, conferma), e si chiude a operazione finita. Se
    // la si abbandona a metà il cookie scade da sé dopo un'ora invece dei 400
    // giorni di serie: è la durata scritta nella Cookie Policy.
    _client = createBrowserClient(url, anon, {
      cookieOptions: { maxAge: 60 * 60 },
    });
  }
  return _client;
}
