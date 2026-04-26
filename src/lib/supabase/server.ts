import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Client Supabase per Server Components / Route Handlers / Server Actions.
 * Le set/getAll dei cookie sono nostre → @supabase/ssr le usa per leggere
 * la sessione corrente e per fare il refresh del token. In Server Components
 * non possiamo "set" i cookie (read-only), per quello le scrittura sono
 * gestite dal middleware o dalle route handlers; qui catturiamo l'errore.
 */
export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component context: l'API cookies() non permette set;
            // il middleware si occupa del refresh in tal caso.
          }
        },
      },
    }
  );
}
