"use client";

// =============================================================================
// welcome-gate.tsx — mostra il benvenuto SOLO nel nativo al primo avvio.
// =============================================================================
// Web o benvenuto già visto → passthrough (rende children = login).
// Nativo + mai visto → WelcomeSlides.
//
// ⚠️ ALLA FINE NON SI RICARICA LA PAGINA. Prima si faceva
// `window.location.assign("/login/")`, ed era un giro inutile — il login è già
// `children` di questo gate, basta smettere di coprirlo. Quel giro costava una
// ricarica completa del WebView, e se l'idratazione non andava a buon fine si
// restava sul rettangolo vuoto di `show === null`: schermo bianco, e l'unico
// rimedio era chiudere e riaprire l'app. Successo il 9 agosto, toccando
// «Ho già un account».
//
// La stessa trappola è chiusa due volte: qui sotto non si resta MAI su
// `show === null` più di un istante, perché una lettura che non torna viene
// superata da un timeout.
// =============================================================================

import * as React from "react";
import { isNative, IS_NATIVE_BUILD } from "@/lib/native";
import { getWelcomeSeen } from "@/lib/onboarding/flags";
import { WelcomeSlides } from "./welcome-slides";

/** Oltre questo, si mostra il login e amen: meglio un benvenuto saltato che
 *  un'app che non parte. */
const DECISION_TIMEOUT_MS = 2000;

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
    // Rete di sicurezza: qualunque cosa succeda alla lettura del flag, entro
    // due secondi si decide. Senza, un `await` che non torna lascia l'utente
    // davanti a uno schermo vuoto senza nemmeno un errore.
    const timer = window.setTimeout(() => {
      if (!cancelled) setShow((cur) => (cur === null ? false : cur));
    }, DECISION_TIMEOUT_MS);

    void (async () => {
      let seen = false;
      try {
        seen = await getWelcomeSeen();
      } catch {
        // Flag illeggibile: si passa al login. Rivedere il benvenuto è un
        // fastidio, non poter entrare è un'app rotta.
      }
      if (!cancelled) setShow(!seen);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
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
          // login al mount): è il canale affidabile nel WebView, dove la query
          // string di una navigazione piena si perde con l'export statico.
          try {
            window.localStorage.setItem("familyvault.login.mode", mode);
          } catch {
            /* storage pieno/negato: il login parte sulla tab di accesso */
          }
          // Niente navigazione: si scopre il login, che è già qui sotto.
          setShow(false);
        }}
      />
    );
  }
  return <>{children}</>;
}
