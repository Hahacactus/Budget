"use client";

// =============================================================================
// use-profile.ts — un profilo solo, visto da più schermate.
// =============================================================================
// L'intestazione delle Impostazioni e la schermata Profilo sono due pagine
// diverse. Se ciascuna si carica il profilo per conto suo, cambiare la foto
// nella seconda non si vede nella prima finché non si riavvia l'app — che è
// esattamente il difetto segnalato («la metto e poi non vedo subito di averla
// messa in alto»).
//
// Quindi: una copia sola in memoria, e chi la cambia avvisa tutti. Un modulo e
// non un contesto React, per lo stesso motivo delle chiavi crittografiche —
// serve anche fuori dall'albero dei componenti, e infilarci un provider in più
// nel layout costa più di quanto renda.

import * as React from "react";
import { loadMyProfile, type MyProfile } from "./store";

let cache: MyProfile | null = null;
let caricamentoInCorso: Promise<void> | null = null;
const iscritti = new Set<() => void>();

function avvisa() {
  for (const f of iscritti) f();
}

/** Aggiorna la copia condivisa. La chiama chi SCRIVE (l'editor del profilo),
 *  subito dopo un salvataggio riuscito: così l'intestazione cambia nello
 *  stesso istante, senza aspettare un altro giro di rete. */
export function setProfileCache(p: MyProfile | null): void {
  cache = p;
  avvisa();
}

/** Svuota la copia. Al logout: senza, il profilo di chi esce resterebbe in
 *  memoria e comparirebbe al prossimo che accede sullo stesso dispositivo. */
export function clearProfileCache(): void {
  cache = null;
  caricamentoInCorso = null;
  avvisa();
}

async function caricaUnaVolta(): Promise<void> {
  // ⚠️ Una promessa condivisa e non un flag booleano: due componenti montati
  // nello stesso render partirebbero entrambi, e `loadMyProfile` decifra la
  // foto — sarebbero due decifrature per lo stesso dato.
  if (!caricamentoInCorso) {
    caricamentoInCorso = (async () => {
      try {
        cache = await loadMyProfile();
      } catch {
        // Senza rete resta il cerchio con le iniziali: non è un errore da
        // mostrare, la schermata funziona lo stesso.
        cache = cache ?? { username: null, photo: null };
      }
      avvisa();
    })();
  }
  return caricamentoInCorso;
}

export function useMyProfile(): {
  profile: MyProfile | null;
  refresh: () => Promise<void>;
} {
  const [, forza] = React.useReducer((n: number) => n + 1, 0);

  React.useEffect(() => {
    iscritti.add(forza);
    void caricaUnaVolta();
    return () => {
      iscritti.delete(forza);
    };
  }, []);

  const refresh = React.useCallback(async () => {
    caricamentoInCorso = null;
    await caricaUnaVolta();
  }, []);

  return { profile: cache, refresh };
}
