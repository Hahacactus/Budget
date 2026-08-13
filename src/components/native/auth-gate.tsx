"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { purgeLocalData } from "@/lib/storage/sync";
import { lock, forgetDeviceKey } from "@/lib/crypto-session";
import { clearKeyRing } from "@/lib/storage/key-ring";
import { clearWidgetSnapshot } from "@/lib/widget/push";
import { clearProfileCache } from "@/lib/profile/use-profile";
import { isLocalOnly } from "@/lib/storage/mode";
import { unlockKeysFromDevice, resumePendingMigration } from "@/lib/storage/unlock";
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
        // 1. Chi ha già fatto l'accesso su questo dispositivo entra SUBITO.
        //    L'unica cosa che deve precedere lo store è la chiave, che sta nel
        //    Keychain: lettura locale, millisecondi. Senza, il primo `load()`
        //    troverebbe righe cifrate e mostrerebbe «chiavi bloccate».
        const known = await hasLoginMarker();
        if (cancelled) return;
        if (known) {
          await unlockKeysFromDevice();
          // Istantanea quando non c'è niente da cifrare (il caso normale). Va
          // attesa nell'altro caso: righe in chiaro con le chiavi presenti non
          // si lasciano leggere, e l'app si mostrerebbe vuota.
          await resumePendingMigration();
          if (cancelled) return;
          setReady(true);
        }

        // 2. La sessione si verifica DOPO, senza far aspettare nessuno.
        //    ⚠️ Qui se ne andavano 30 secondi col telefono in aereo:
        //    `getSession()` senza rete non fallisce subito, riprova con attese
        //    che raddoppiano ogni volta. Metterlo davanti al primo pixel
        //    significava un'app che sembrava rotta ogni volta che la rete non
        //    c'era.
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session) {
          await setLoginMarker();
          if (!known) {
            // Primo accesso su questo dispositivo: qui l'attesa non si può
            // evitare, non c'è ancora niente di locale da mostrare.
            await unlockKeysFromDevice();
            await resumePendingMigration();
            if (cancelled) return;
            setReady(true);
          }
          return;
        }
        // Nessuna sessione: chi era già entrato resta dentro (offline o token
        // da rinnovare), gli altri al login.
        if (!known) router.replace("/login");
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
        // E la fotografia del widget: sta FUORI dall'app, sulla home del
        // telefono, e i widget della schermata di blocco la mostrano perfino a
        // telefono bloccato. Senza questa riga i numeri di chi esce restano lì
        // per il prossimo che accede — l'unico dato che sopravviverebbe a un
        // logout.
        void clearWidgetSnapshot();
        // Senza, il profilo di chi esce resterebbe in memoria e comparirebbe
        // in cima alle Impostazioni del prossimo che accede sul dispositivo.
        clearProfileCache();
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
