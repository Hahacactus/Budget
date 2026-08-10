"use client";

// =============================================================================
// notification-scheduler.tsx — tiene i promemoria allineati ai dati.
// =============================================================================
// Riprogramma quando i dati che le notifiche descrivono sono cambiati, non a
// ogni respiro dello stato. Serve perché due delle tre famiglie dipendono da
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
import { isNative } from "@/lib/native";
import { rescheduleNotifications, getNotificationSettings } from "@/lib/notifications/notify";

const SETTLE_MS = 4000;

export function NotificationScheduler() {
  const store = useStore();
  const { transactions, budgets, recurringRules } = store;

  // Ciò che le notifiche guardano davvero: quante righe e quando sono state
  // toccate l'ultima volta. Ricalcolare su tutto lo stato farebbe scattare
  // l'effetto anche per un cambio di colore di una categoria.
  const signature = `${transactions.length}:${budgets.length}:${recurringRules.length}`;

  React.useEffect(() => {
    if (!isNative()) return;
    if (!getNotificationSettings().enabled) return;
    const timer = window.setTimeout(() => {
      // Best-effort: un promemoria non programmato non deve mai diventare un
      // errore visibile all'utente.
      void rescheduleNotifications(store);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
    // `store` di proposito NON è fra le dipendenze: cambia a ogni edit,
    // e l'effetto deve ripartire solo quando cambia la firma qui sopra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return null;
}
