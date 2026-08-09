"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { isNative } from "@/lib/native";

// =============================================================================
// deep-link-handler.tsx — un link del sito aperto dentro l'app ci deve restare
// =============================================================================
// Serve a una cosa sola, ma importante: il link di reimpostazione password.
// Aperto in Safari, quel link cambia la password e lascia indietro la chiave
// dei dati, che vive solo dentro l'app. Aperto QUI, la chiave segue la
// password nuova e i movimenti restano leggibili.
//
// ⚠️ Senza questo listener, associare il dominio all'app sarebbe un
// PEGGIORAMENTO: iOS aprirebbe l'app, il token resterebbe nell'URL di sistema
// e la pagina di reimpostazione non verrebbe mai raggiunta. E i link della
// mail valgono una volta sola, quindi l'utente resterebbe senza via d'uscita.
//
// Il percorso di sistema è: entitlement `applinks:` (già presente) + la voce
// "applinks" nell'AASA servita dal sito (non ancora attiva, di proposito) +
// questo listener. I primi due sono configurazione; questo è l'unico pezzo che
// deve viaggiare nel bundle, ed è per questo che c'è già.
// =============================================================================

/** I percorsi che ha senso aprire nell'app. Una lista chiusa e non "qualunque
 *  path": un link ricevuto dall'esterno non deve poter portare l'utente dove
 *  vuole dentro un'app che mostra i suoi soldi. */
const ALLOWED = ["/login/reset", "/login/confirmed"];

export function DeepLinkHandler() {
  const router = useRouter();

  React.useEffect(() => {
    if (!isNative()) return;
    let remove: (() => void) | undefined;

    void (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appUrlOpen", ({ url }) => {
          try {
            const target = new URL(url);
            if (!ALLOWED.includes(target.pathname)) return;
            // Query E hash vanno tenuti entrambi: il token del reset viaggia
            // ora nell'una ora nell'altro a seconda del flusso (verifyOtp,
            // PKCE, implicito). Perderne uno significa un link che non apre.
            router.replace(`${target.pathname}${target.search}${target.hash}`);
          } catch {
            // URL malformato: si ignora. Meglio non fare niente che navigare
            // in un posto imprevisto.
          }
        });
        remove = () => void handle.remove();
      } catch {
        // Plugin assente: l'app funziona, semplicemente i link restano fuori.
      }
    })();

    return () => remove?.();
  }, [router]);

  return null;
}
