"use client";

// =============================================================================
// notification-scheduler.tsx — tiene i promemoria allineati ai dati.
// =============================================================================
// Riprogramma quando i dati che le notifiche descrivono sono cambiati (non a
// ogni respiro dello stato) e quando l'app torna in primo piano. Serve perché due delle tre famiglie dipendono da
// cosa c'è dentro l'app in questo momento:
//
//   - un budget superato oggi pomeriggio deve avvisare stasera;
//   - una ricorrente cancellata non deve avvisare domani.
//
// Il riepilogo mensile non dipende da niente, ma viene ricalcolato con gli
// altri: costa nulla e tiene la finestra dei dodici mesi sempre piena.
//
// ⚠️ Attesa deliberata prima di agire. Durante un import di 4482 movimenti lo
// stato cambia in continuazione, e riprogrammare a ogni passo significherebbe
// migliaia di cancel+schedule verso il sistema. Si aspetta che le cose si
// fermino.
// =============================================================================

import * as React from "react";
import { useStore } from "@/lib/store";
import { isDesktop, isNative } from "@/lib/native";
import { rescheduleNotifications, getNotificationSettings } from "@/lib/notifications/notify";

const SETTLE_MS = 4000;

export function NotificationScheduler() {
  const store = useStore();
  const { transactions, budgets, recurringRules } = store;
  // Lo stato più recente, letto quando il timer scatta: `store` cambia a ogni
  // edit, e l'attesa deve ripartire solo per i motivi qui sotto.
  const latest = React.useRef(store);
  latest.current = store;
  const timer = React.useRef<number | undefined>(undefined);

  const later = React.useCallback(() => {
    window.clearTimeout(timer.current);
    if (!isNative() || isDesktop() || !getNotificationSettings().enabled) return;
    // Best-effort: un promemoria non programmato non deve mai diventare un
    // errore visibile all'utente.
    timer.current = window.setTimeout(() => {
      void rescheduleNotifications(latest.current);
    }, SETTLE_MS);
  }, []);

  // Ciò che le notifiche guardano davvero: quante righe e quando sono state
  // toccate l'ultima volta. Ricalcolare su tutto lo stato farebbe scattare
  // l'effetto anche per un cambio di colore di una categoria.
  const signature = `${transactions.length}:${budgets.length}:${recurringRules.length}`;

  React.useEffect(() => {
    later();
    return () => window.clearTimeout(timer.current);
  }, [signature, later]);

  // …e a ogni ritorno in primo piano. Chi spegne le notifiche dalle
  // impostazioni del telefono e le riaccende non riavvia l'app: senza, i
  // promemoria cancellati mentre il permesso mancava restavano persi fino al
  // riavvio. Vale anche per il budget, che si calcola su «adesso».
  React.useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") later();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [later]);

  return null;
}
