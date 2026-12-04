"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShellSkeleton } from "@/components/layout/page-skeleton";
import { createClient } from "@/lib/supabase/client";
import { purgeLocalData } from "@/lib/storage/sync";
import { lock, forgetDeviceKey } from "@/lib/crypto-session";
import { clearKeyRing } from "@/lib/storage/key-ring";
import { clearWidgetSnapshot } from "@/lib/widget/push";
import { clearProfileCache } from "@/lib/profile/use-profile";
import { clearGroupPhotoCache } from "@/lib/groups/use-group-photos";
import { clearMembershipCache } from "@/lib/groups/membership-cache";
import { isLocalOnly } from "@/lib/storage/mode";
import { forgetLastUid } from "@/lib/onboarding/flags";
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
  const pathname = usePathname();
  // Sul web si parte subito "pronti"; nel nativo si attende il check.
  // IS_NATIVE_BUILD (costante di build) e NON isNative(): il primo render deve
  // combaciare con l'HTML pre-renderizzato del bundle → niente hydration
  // mismatch (React #418/#423 all'avvio nativo).
  const [ready, setReady] = React.useState(() => !IS_NATIVE_BUILD);

  // Passati 400 ms dall'apertura le sagome compaiono subito (globals.css,
  // `.skeleton-delayed`): prima no, sennò un avvio rapido le faceva scattare
  // per un istante. `performance.now()` conta dall'apertura della pagina, non
  // da quando arriva il JavaScript. Fuori dall'effetto sotto: vale anche sul web.
  React.useEffect(() => {
    const now = () => document.documentElement.classList.add("fv-sk-now");
    window.setTimeout(now, Math.max(0, 400 - performance.now()));
  }, []);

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
          if (!known) {
            // Una sessione senza la chiave sul dispositivo non viene dalla
            // password scritta qui: viene da un link della mail (reset non
            // finito, conferma dell'account). Entrare così voleva dire «chiavi
            // bloccate», cioè dati che sembravano persi (1° ottobre, dai log:
            // /verify, app chiusa, riaperta senza dati). Si chiede la password,
            // che apre le chiavi. Il replace anche qui: senza rete `signOut`
            // non toglie la sessione e il SIGNED_OUT qui sotto non arriva.
            if (!(await unlockKeysFromDevice())) {
              await supabase.auth.signOut({ scope: "local" });
              if (!cancelled) router.replace("/login");
              return;
            }
            await setLoginMarker();
            // Primo accesso su questo dispositivo: qui l'attesa non si può
            // evitare, non c'è ancora niente di locale da mostrare.
            await resumePendingMigration();
            if (cancelled) return;
            setReady(true);
          } else {
            await setLoginMarker();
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
        // Anche le foto dei GRUPPI: restano in memoria come quelle
        // personali, e non devono farsi vedere dal prossimo che accede.
        clearGroupPhotoCache();
        // E gruppi e membri dell'ultima apertura (membership-cache.ts).
        clearMembershipCache();
        // E l'ultimo uid ricordato: i flag di onboarding sono per-utente e
        // senza questo il prossimo che accede leggerebbe quelli del precedente.
        void forgetLastUid();
        router.replace("/login");
      }
    });

    // 🔴 IL RINNOVO DEL TOKEN VA ACCESO E SPENTO A MANO NELL'APP NATIVA.
    //
    // supabase-js rinnova da solo con un `setInterval`. Su un telefono quel
    // timer NON gira mentre l'app è sospesa: iOS congela il processo. Un'app
    // riaperta dopo giorni si ritrova il token scaduto e il rinnovo non è mai
    // partito — ed è il motivo per cui «l'accesso si perde troppo spesso»
    // nonostante il progetto non imponga nessuna scadenza alle sessioni
    // (verificato: `auth.sessions.not_after` è nullo su tutte, eppure nessuna
    // sopravviveva più di tre giorni).
    //
    // `startAutoRefresh()` fa un giro SUBITO oltre a riavviare il timer:
    // chiamarlo al ritorno in primo piano è ciò che rinnova il token appena
    // l'app si riapre. `stopAutoRefresh()` in background evita che il timer
    // parta a vuoto mentre non c'è rete né processo.
    let removeAppState: (() => void) | null = null;
    void (async () => {
      const { App } = await import("@capacitor/app");
      void supabase.auth.startAutoRefresh();
      const handle = await App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) void supabase.auth.startAutoRefresh();
        else void supabase.auth.stopAutoRefresh();
      });
      if (cancelled) {
        void handle.remove();
        return;
      }
      removeAppState = () => void handle.remove();
    })();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
      removeAppState?.();
      void supabase.auth.stopAutoRefresh();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) {
    // Niente logo (si vedeva per un istante, ed era peggio di niente) e
    // nemmeno lo schermo vuoto che c'era dopo: la sagoma dell'app, che sta già
    // nell'HTML (una per pagina) e si disegna prima del JavaScript. Vedi AppShellSkeleton.
    return <AppShellSkeleton path={pathname} />;
  }
  return <>{children}</>;
}
