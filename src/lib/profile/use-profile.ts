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
//
// 🔴 **E una copia anche su DISCO.** Con la sola copia in memoria ogni avvio
// ripartiva da zero: un giro di rete più la decifratura della foto, e nel
// frattempo le Impostazioni dicevano «non hai messo né nome né foto» — cioè
// una schermata che afferma il falso, non una che sta caricando. Sul disco sta
// in chiaro, come la fotografia del widget e le foto dei gruppi, e per lo
// stesso motivo: la cifratura difende dal SERVER, non dal telefono di chi lo
// possiede. Si cancella all'uscita dall'account.

import * as React from "react";
import { loadMyProfile, type MyProfile } from "./store";

const DISCO_KEY = "familyvault.profile";

let cache: MyProfile | null = null;
let caricamentoInCorso: Promise<void> | null = null;
const iscritti = new Set<() => void>();

function avvisa() {
  for (const f of iscritti) f();
}

function scriviSuDisco() {
  if (typeof window === "undefined") return;
  try {
    if (cache) localStorage.setItem(DISCO_KEY, JSON.stringify(cache));
    else localStorage.removeItem(DISCO_KEY);
  } catch {
    // Spazio esaurito o modalità privata: la copia in memoria basta a far
    // funzionare la sessione, si perde solo la partenza istantanea.
  }
}

// Letta al primo import del modulo: quando il primo componente si disegna, il
// profilo c'è già.
if (typeof window !== "undefined") {
  try {
    const grezzo = localStorage.getItem(DISCO_KEY);
    if (grezzo) {
      const p = JSON.parse(grezzo) as MyProfile;
      if (p && typeof p === "object") {
        cache = { username: p.username ?? null, photo: p.photo ?? null };
      }
    }
  } catch {
    cache = null;
  }
}

/** Aggiorna la copia condivisa. La chiama chi SCRIVE (l'editor del profilo),
 *  subito dopo un salvataggio riuscito: così l'intestazione cambia nello
 *  stesso istante, senza aspettare un altro giro di rete. */
export function setProfileCache(p: MyProfile | null): void {
  cache = p;
  scriviSuDisco();
  avvisa();
}

/** Svuota la copia. Al logout: senza, il profilo di chi esce resterebbe in
 *  memoria — e ora anche su disco — e comparirebbe al prossimo che accede
 *  sullo stesso dispositivo. */
export function clearProfileCache(): void {
  cache = null;
  caricamentoInCorso = null;
  scriviSuDisco();
  avvisa();
}

async function caricaUnaVolta(): Promise<void> {
  // ⚠️ Una promessa condivisa e non un flag booleano: due componenti montati
  // nello stesso render partirebbero entrambi, e `loadMyProfile` decifra la
  // foto — sarebbero due decifrature per lo stesso dato.
  if (!caricamentoInCorso) {
    const giro = (async () => {
      let riprovare = false;
      try {
        const fresco = await loadMyProfile();
        if (fresco) {
          // ⚠️ Una foto che non si è potuta APRIRE non cancella quella che
          // stiamo già mostrando: `photoLocked` vuol dire «c'è ma la chiave
          // non era ancora in sessione», e sovrascriverla con null farebbe
          // sparire dallo schermo una foto che esiste.
          cache = {
            username: fresco.username,
            photo: fresco.photoLocked
              ? fresco.photo ?? cache?.photo ?? null
              : fresco.photo,
          };
          scriviSuDisco();
          riprovare = Boolean(fresco.photoLocked);
        }
      } catch {
        // Senza rete resta ciò che c'è (copia su disco o iniziali): non è un
        // errore da mostrare, la schermata funziona lo stesso.
        cache = cache ?? { username: null, photo: null };
        riprovare = true;
      }
      // Il risultato non è definitivo: la prossima schermata che monta
      // rifà il giro, invece di trascinarsi dietro un profilo a metà.
      if (riprovare) caricamentoInCorso = null;
      avvisa();
    })();
    caricamentoInCorso = giro;
    return giro;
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
