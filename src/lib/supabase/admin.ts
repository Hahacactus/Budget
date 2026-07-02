import { createClient } from "@supabase/supabase-js";

// =============================================================================
// Client Supabase con privilegi service_role — SOLO server-side.
// =============================================================================
// La chiave `SUPABASE_SERVICE_ROLE_KEY` scavalca la RLS: NON deve MAI finire nel
// bundle client. Per questo NON ha il prefisso NEXT_PUBLIC_ e questo modulo va
// importato esclusivamente da Route Handlers/Server (mai da componenti client).
// Usato solo per operazioni admin come l'eliminazione definitiva dell'account.
// Ritorna null se la chiave non è configurata, così il chiamante può rispondere
// con un errore controllato invece di crashare.
// =============================================================================

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
