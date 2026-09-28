"use client";

// =============================================================================
// widget-sync.tsx — tiene la fotografia del widget al passo coi dati.
// =============================================================================
// Il widget di iOS non può leggere i dati da sé (processo separato, e la chiave
// di cifratura non esce dall'app): vede solo la fotografia che l'app gli lascia.
// Questo componente è l'unico posto che gliela rinfresca, e ha una sola cosa da
// azzeccare — QUANDO.
//
// Le dipendenze sono gli ARRAY, non le loro lunghezze. Lo store li sostituisce
// a ogni modifica, quindi l'identità cambia anche quando si corregge l'importo
// di un movimento che c'era già: contare le righe lascerebbe sulla home un
// numero che l'app dentro ha già cambiato, e nessuno saprebbe perché.
// =============================================================================

import * as React from "react";
import { useStore } from "@/lib/store";
import { isDesktop, isNative } from "@/lib/native";
import { pushWidgetSnapshot } from "@/lib/widget/push";

/** Quanto si aspetta che le cose si fermino prima di scrivere.
 *
 *  Un import di 4482 movimenti fa avanzare lo stato a lotti: senza attesa si
 *  riscriverebbe (e si farebbero ridisegnare i widget) una volta per lotto, per
 *  mostrare alla fine lo stesso identico risultato. Corto quanto basta perché
 *  chi aggiunge una spesa e torna subito alla home trovi il numero nuovo. */
const SETTLE_MS = 1500;

export function WidgetSync() {
  const store = useStore();
  const { ready, accounts, categories, transactions, budgets } = store;

  React.useEffect(() => {
    if (!isNative() || isDesktop()) return;
    // ⚠️ Prima che il primo caricamento sia finito gli array sono VUOTI, e una
    // fotografia vuota è indistinguibile da "non hai nessun dato": il widget
    // mostrerebbe zero euro a ogni riavvio, per poi correggersi. Peggio che non
    // aggiornarsi affatto.
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void pushWidgetSnapshot(store);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
    // `store` di proposito NON è fra le dipendenze: cambia a ogni render e
    // rimetterebbe in moto il timer all'infinito. Ci sono le quattro raccolte
    // da cui la fotografia è fatta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, accounts, categories, transactions, budgets]);

  return null;
}
