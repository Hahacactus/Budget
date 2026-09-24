"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { App } from "@capacitor/app";
import { clearLoginMarker, isNative } from "@/lib/native";
import { isLockEnabled, verifyBiometric } from "@/lib/app-lock";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// AppLockGate — overlay di blocco biometrico (Face ID / Touch ID).
// =============================================================================
// Se il blocco è attivo (build nativa), copre l'app finché non si verifica
// l'identità: all'AVVIO e al RIENTRO dal background.
//
// ⚠️ ANTI-LOOP (bug risolto): la sheet biometrica di iOS fa passare l'app per
// "resign active → become active". Senza guardia, il "become active" veniva
// letto come "rientro dal background" → ri-blocco → nuova sheet → resign active
// → LOOP infinito (app inutilizzabile). `checkingRef` marca il periodo in cui
// la sheet è nostra: durante (e per un attimo dopo) IGNORIAMO gli appStateChange.
//
// 🚪 VIA DI FUGA: l'overlay offre sempre "Esci" (logout), così un biometrico
// che fallisce non intrappola mai l'utente.
// =============================================================================

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [locked, setLocked] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const enabledRef = React.useRef(false);
  const wasBackgroundRef = React.useRef(false);
  // true mentre la sheet biometrica è a schermo (e per un attimo dopo): serve a
  // ignorare gli appStateChange che la sheet stessa provoca → niente loop.
  const checkingRef = React.useRef(false);

  const attemptUnlock = React.useCallback(async () => {
    if (checkingRef.current) return; // già in corso → non impilare/loopare
    checkingRef.current = true;
    setChecking(true);
    const ok = await verifyBiometric();
    setChecking(false);
    if (ok) setLocked(false);
    // Tieni la guardia ancora un attimo: l'evento "become active" del ritorno
    // dalla sheet arriva subito DOPO la risoluzione → va ignorato anch'esso.
    setTimeout(() => {
      checkingRef.current = false;
    }, 800);
  }, []);

  const handleSignOut = React.useCallback(async () => {
    setSigningOut(true);
    try {
      await createClient().auth.signOut();
    } catch {
      /* procedi comunque all'uscita */
    }
    // La radice e non "/login/": su Android Capacitor risponde a ogni
    // indirizzo interno con la pagina della radice, e "/login/" si apriva
    // sulla dashboard senza sessione, cioè uno schermo vuoto. Da "/" AuthGate
    // porta al login — purché il marcatore sia già tolto: quello di AuthGate
    // parte all'uscita ma non è atteso, e la ricarica arriverebbe prima.
    await clearLoginMarker();
    window.location.assign("/");
  }, []);

  React.useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;

    (async () => {
      const enabled = await isLockEnabled();
      if (cancelled) return;
      enabledRef.current = enabled;
      if (enabled) {
        setLocked(true);
        void attemptUnlock();
      }
    })();

    const sub = App.addListener("appStateChange", ({ isActive }) => {
      if (!enabledRef.current) return;
      // Ignora i cambi di stato causati dalla nostra stessa sheet biometrica.
      if (checkingRef.current) return;
      if (!isActive) {
        wasBackgroundRef.current = true;
      } else if (wasBackgroundRef.current) {
        wasBackgroundRef.current = false;
        setLocked(true);
        void attemptUnlock();
      }
    });

    return () => {
      cancelled = true;
      void sub.then((s) => s.remove());
    };
  }, [attemptUnlock]);

  return (
    <>
      {children}
      {locked ? (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-background">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <div className="text-center px-8">
            <p className="text-lg font-semibold">BudgetBase</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("lock.locked")}
            </p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <button
              onClick={() => void attemptUnlock()}
              disabled={checking || signingOut}
              className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {checking ? t("lock.checking") : t("lock.unlock")}
            </button>
            <button
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="text-sm text-muted-foreground underline underline-offset-4 disabled:opacity-60"
            >
              {t("settings.signOut")}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
