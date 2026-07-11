"use client";

// =============================================================================
// welcome-gate.tsx — mostra il benvenuto SOLO nel nativo al primo avvio.
// =============================================================================
// Web o welcome già visto → passthrough (rende children = login). Nativo + non
// visto → WelcomeSlides. Alla fine ricarica /login (nel nativo servito da
// /login/) con la tab giusta: al reload welcome.seen è true → passthrough.
// =============================================================================

import * as React from "react";
import { isNative, IS_NATIVE_BUILD } from "@/lib/native";
import { getWelcomeSeen } from "@/lib/onboarding/flags";
import { WelcomeSlides } from "./welcome-slides";

export function WelcomeGate({ children }: { children: React.ReactNode }) {
  // Stato iniziale da IS_NATIVE_BUILD (costante di build), NON da isNative():
  // il primo render deve combaciare con l'HTML pre-renderizzato → niente
  // hydration mismatch (React #418/#423) all'avvio nativo.
  const [show, setShow] = React.useState<boolean | null>(() =>
    IS_NATIVE_BUILD ? null : false
  );

  React.useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;
    void (async () => {
      const seen = await getWelcomeSeen();
      if (!cancelled) setShow(!seen);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (show === null) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }
  if (show) {
    return (
      <WelcomeSlides
        onDone={(mode) => {
          // La tab di destinazione viaggia in localStorage (one-shot, letta dal
          // login): nel WebView Capacitor la query string di una navigazione
          // piena non è affidabile con l'export statico. La query resta come
          // fallback per i vecchi percorsi.
          try {
            window.localStorage.setItem("familyvault.login.mode", mode);
          } catch {
            /* storage pieno/negato: resta il fallback query */
          }
          window.location.assign(
            mode === "signup" ? "/login/?mode=signup" : "/login/"
          );
        }}
      />
    );
  }
  return <>{children}</>;
}
