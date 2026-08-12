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
// Il percorso di sistema è: entitlement `applinks:` + la voce "applinks"
// nell'AASA servita dal sito + questo listener. Devono esserci tutti e tre:
// i primi due sono configurazione, questo è l'unico pezzo che viaggia nel
// bundle — e va quindi con una build nuova, non con un deploy del sito.
//
// Vale anche per il link di CONFERMA dell'account, per lo stesso motivo:
// aperto in Safari confermerebbe l'indirizzo lasciando l'utente fuori
// dall'app, che è dove poi deve accedere.
// =============================================================================

/** I percorsi che ha senso aprire nell'app. Una lista chiusa e non "qualunque
 *  path": un link ricevuto dall'esterno non deve poter portare l'utente dove
 *  vuole dentro un'app che mostra i suoi soldi. */
const ALLOWED = ["/login/reset", "/login/confirmed"];

/** Dove può portare il tocco su un widget. Schema privato `budgetbase://`,
 *  dichiarato in `App/Info.plist`.
 *
 *  ⚠️ Elenco chiuso per lo stesso motivo di `ALLOWED`, e qui vale doppio: uno
 *  schema personalizzato lo può invocare chiunque — basta un link su una
 *  pagina web — e non c'è modo di distinguere il widget da un estraneo. Le tre
 *  destinazioni sono tutte schermate di sola LETTURA: nessuna compie
 *  un'azione, nessuna accetta parametri. Aggiungerne una che apra un modulo
 *  precompilato, o peggio che salvi qualcosa, vorrebbe dire dare a una pagina
 *  web il potere di scrivere nei conti di chi la visita. */
const WIDGET_ROUTES: Record<string, string> = {
  budget: "/budget",
  accounts: "/accounts",
  transactions: "/transactions",
};

/** Il passaggio di consegne fra il link di sistema e la pagina che lo consuma.
 *  One-shot: chi lo legge lo cancella, così un token già speso non riappare al
 *  prossimo avvio facendo credere a un link valido. */
export const DEEP_LINK_KEY = "familyvault.deeplink";

/** Quello che il link portava con sé (query e/o fragment), se c'è. Consumarlo
 *  è parte del contratto: si legge una volta e sparisce. */
export function takeDeepLinkParams(): string | null {
  try {
    const v = localStorage.getItem(DEEP_LINK_KEY);
    if (v) localStorage.removeItem(DEEP_LINK_KEY);
    return v;
  } catch {
    return null;
  }
}

export function DeepLinkHandler() {
  const router = useRouter();

  React.useEffect(() => {
    if (!isNative()) return;
    let remove: (() => void) | undefined;
    // Lo stesso link può arrivare da due strade (evento e URL di lancio):
    // aprirlo due volte rimetterebbe in consegna un token già speso, che al
    // giro dopo si presenterebbe come "link non valido".
    let lastHandled: string | null = null;

    const open = (url: string) => {
      if (url === lastHandled) return;
      lastHandled = url;
      try {
        const target = new URL(url);
        // Tocco su un widget: `budgetbase://budget`. La destinazione sta
        // nell'host, non nel percorso — `new URL("budgetbase://budget")` lascia
        // il pathname vuoto — e non porta mai niente con sé.
        if (target.protocol === "budgetbase:") {
          const route = WIDGET_ROUTES[target.host];
          if (route) router.replace(route);
          return;
        }
        if (!ALLOWED.includes(target.pathname)) return;
        // Query E hash vanno tenuti entrambi: il token del reset viaggia
        // ora nell'una ora nell'altro a seconda del flusso (verifyOtp,
        // PKCE, implicito). Perderne uno significa un link che non apre.
        const rest = `${target.search}${target.hash}`;
        // ⚠️ Nel WebView la query si perde per strada — è la trappola già
        // vista con `window.location.assign`, e qui costerebbe il token di
        // un link che vale UNA volta sola. Il passaggio di consegne va in
        // `localStorage`, che nel nativo è l'unico canale che regge un
        // cambio di pagina; la navigazione qui sotto resta la strada
        // normale, questa è solo la rete sotto.
        try {
          localStorage.setItem(DEEP_LINK_KEY, rest);
        } catch {
          // Storage pieno: si va avanti con la sola navigazione.
        }
        router.replace(`${target.pathname}${rest}`);
      } catch {
        // URL malformato: si ignora. Meglio non fare niente che navigare
        // in un posto imprevisto.
      }
    };

    void (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appUrlOpen", ({ url }) =>
          open(url)
        );
        remove = () => void handle.remove();
        // ⚠️ AVVIO A FREDDO — senza questa riga il link della mail funziona
        // solo se l'app era già aperta. Con l'app chiusa iOS consegna l'URL
        // al lancio, cioè PRIMA che questo listener esista: l'evento non
        // trova nessuno in ascolto e si perde. L'utente tocca il bottone,
        // l'app si apre sulla dashboard o sul login e non succede niente —
        // sembra un bottone morto, e il link vale una volta sola.
        // `getLaunchUrl` è l'unico modo di recuperare quell'URL.
        const launch = await App.getLaunchUrl();
        if (launch?.url) open(launch.url);
      } catch {
        // Plugin assente: l'app funziona, semplicemente i link restano fuori.
      }
    })();

    return () => remove?.();
  }, [router]);

  return null;
}
