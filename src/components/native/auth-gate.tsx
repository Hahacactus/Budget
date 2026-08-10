"use client";

import * as React from "react";
import { markBoot } from "@/lib/boot-trace";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { purgeLocalData } from "@/lib/storage/sync";
import { lock, forgetDeviceKey } from "@/lib/crypto-session";
import { clearKeyRing } from "@/lib/storage/key-ring";
import { isLocalOnly } from "@/lib/storage/mode";
import { unlockKeysFromDevice } from "@/lib/storage/unlock";
import {
  isNative,
  IS_NATIVE_BUILD,
  setLoginMarker,
  hasLoginMarker,
  clearLoginMarker,
} from "@/lib/native";

// =============================================================================
// AuthGate — guardia auth CLIENT-SIDE per la build nativa (Capacitor).
// =============================================================================
// Nel sito web l'accesso alle rotte private è imposto dal middleware Next
// (server). Nell'export statico il middleware non esiste: questo componente,
// montato nel layout (main), fa da equivalente client-side.
//
// Logica (solo quando isNative()):
//  - sessione supabase presente        → entra (e rinnova il marker)
//  - niente sessione MA marker login   → entra comunque: siamo offline o il
//    token va rinnovato; i dati sono locali (SyncRepository) e il refresh
//    avverrà appena torna la rete. Il marker si cancella solo a signout.
//  - niente sessione e niente marker   → replace su /login
//  - evento SIGNED_OUT (signout esplicito o refresh token revocato)
//                                      → pulisce il marker e torna a /login
//
// Sul web è un passthrough totale (il middleware resta l'unica autorità).
// =============================================================================

export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // Sul web si parte subito "pronti"; nel nativo si attende il check.
  // IS_NATIVE_BUILD (costante di build) e NON isNative(): il primo render deve
  // combaciare con l'HTML pre-renderizzato del bundle → niente hydration
  // mismatch (React #418/#423 all'avvio nativo).
  const [ready, setReady] = React.useState(() => !IS_NATIVE_BUILD);

  React.useEffect(() => {
    if (!isNative()) return;
    // Modalità "solo questo dispositivo": non esiste un account da verificare.
    // Il controllo sta QUI e non nel render perché il primo render deve
    // combaciare con l'HTML pre-renderizzato (localStorage non esiste in SSR):
    // leggerlo durante il render darebbe hydration mismatch.
    if (isLocalOnly()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    const supabase = createClient();

    (async () => {
      try {
        markBoot("authgate:sessione");
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session) {
          await setLoginMarker();
          // Riavvio dell'app: la chiave e' nel Keychain e la password non
          // serve. Se non c'e' (reinstallazione, dispositivo nuovo) si entra
          // lo stesso: i dati restano cifrati e illeggibili finche' non si
          // rientra con la password, ma l'app non si blocca.
          markBoot("authgate:chiavi-dal-dispositivo");
          await unlockKeysFromDevice();
          setReady(true);
          return;
        }
        if (await hasLoginMarker()) {
          // Offline / token scaduto ma utente già loggato in passato.
          if (!cancelled) setReady(true);
          return;
        }
        router.replace("/login");
      } catch {
        // Errore imprevisto nel check: non bloccare l'utente fuori dai suoi
        // dati locali se risulta già loggato.
        if (!cancelled && (await hasLoginMarker())) setReady(true);
        else if (!cancelled) router.replace("/login");
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        // SEC: pulizia TOTALE dei dati locali (stato + coda sync + mirror):
        // il prossimo login potrebbe essere un altro utente.
        purgeLocalData();
        // E le chiavi con loro: senza, i dati locali del prossimo utente
        // sarebbero decifrabili con la chiave del precedente.
        lock();
        clearKeyRing();
        void forgetDeviceKey();
        void clearLoginMarker();
        router.replace("/login");
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) {
    // Splash minimale mentre decidiamo (evita flash della dashboard).
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }
  return <>{children}</>;
}
