"use client";

// =============================================================================
// use-group-photos.ts — le foto dei gruppi, decifrate UNA volta sola.
// =============================================================================
// 🔴 Prima ogni schermata se le apriva per conto suo, e il selettore in cima
// alle pagine lo faceva **solo all'apertura del menu**: fino ad allora il
// bottone mostrava l'icona generica, e una foto appena caricata «compariva dopo
// un bel po'» — cioè al primo giro utile di un'altra schermata. Segnalato il
// 14 agosto.
//
// Qui la copia è UNA, in memoria, con gli iscritti: chi la aggiorna la aggiorna
// per tutti nello stesso istante. Stesso schema di `profile/use-profile.ts`, e
// per lo stesso motivo — la foto la si vede in tre posti diversi e devono dire
// la stessa cosa.
//
// ⚠️ La chiave della cache è il CIFRATO, non l'id: se qualcuno cambia la foto
// del gruppo l'involucro cambia, e la voce vecchia va scartata da sé. Con l'id
// da solo resterebbe appesa la foto precedente finché non si riavvia l'app.

import * as React from "react";
import { decryptGroupPhotos } from "./group-crypto";

/** id gruppo → { cifrato che l'ha prodotta, foto aperta }. */
const cache = new Map<string, { enc: string; url: string }>();
const iscritti = new Set<() => void>();

function avvisa() {
  iscritti.forEach((f) => f());
}

// -----------------------------------------------------------------------------
// La copia su disco
// -----------------------------------------------------------------------------
// 🔴 **Senza, a ogni avvio si aspettano DUE giri di rete più una RSA.** La foto
// arriva solo dopo: elenco dei gruppi → riga di `group_keys` → apertura della
// chiave → decifratura. Sono i «secondi prima di vedere la foto» segnalati il
// 14 agosto, e si ripagavano identici a ogni singola apertura dell'app.
//
// ⚠️ **Sul disco locale ci va in chiaro, ed è coerente con tutto il resto**:
// sul dispositivo ci sono già i movimenti in chiaro e le chiavi nel Keychain —
// la cifratura difende dal SERVER, non dal telefono in mano al suo padrone. È
// la stessa scelta già fatta per la fotografia del widget.
// Si svuota all'uscita dall'account, insieme alla copia in memoria.
const DISCO_KEY = "familyvault.group.photos";

function leggiDaDisco(): Record<string, { enc: string; url: string }> {
  try {
    return JSON.parse(localStorage.getItem(DISCO_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function scriviSuDisco() {
  try {
    localStorage.setItem(DISCO_KEY, JSON.stringify(Object.fromEntries(cache)));
  } catch {
    /* spazio finito o navigazione privata: si perde solo la scorciatoia */
  }
}

// Al primo import, non al primo render: la cache è pronta prima che qualunque
// schermata la chieda, quindi la foto c'è già al primo disegno.
if (typeof window !== "undefined") {
  for (const [id, v] of Object.entries(leggiDaDisco())) {
    if (v?.enc && v?.url) cache.set(id, v);
  }
}

/** Scrive nella cache una foto già aperta: la usa chi l'ha appena caricata, per
 *  vederla comparire ovunque **subito** invece di aspettare il giro di
 *  ricarica. `null` la toglie. */
export function setGroupPhotoCache(
  groupId: string,
  enc: string | null,
  url: string | null
) {
  if (enc && url) cache.set(groupId, { enc, url });
  else cache.delete(groupId);
  scriviSuDisco();
  avvisa();
}

/** All'uscita dall'account: le foto dei gruppi di chi esce non devono restare
 *  in memoria per il prossimo che accede. */
export function clearGroupPhotoCache() {
  cache.clear();
  try {
    localStorage.removeItem(DISCO_KEY);
  } catch {
    /* niente da fare: la copia in memoria è comunque sparita */
  }
  avvisa();
}

/** Le foto dei gruppi indicati, aperte. Torna solo quelle disponibili: un
 *  gruppo senza foto (o con la chiave non ancora arrivata) non ha una voce, e
 *  chi disegna non mostra nessun segnaposto. */
export function useGroupPhotos(
  gruppi: { id: string; photo: string | null }[]
): Map<string, string> {
  const [, forza] = React.useReducer((n: number) => n + 1, 0);

  React.useEffect(() => {
    iscritti.add(forza);
    return () => {
      iscritti.delete(forza);
    };
  }, [forza]);

  // La firma dice quali gruppi servono E con quale involucro: cambia solo
  // quando cambia davvero qualcosa, quindi l'effetto non riparte a ogni render.
  const firma = gruppi.map((g) => `${g.id}:${g.photo ?? ""}`).join("|");

  React.useEffect(() => {
    const daFare = gruppi.filter(
      (g) => g.photo && cache.get(g.id)?.enc !== g.photo
    );
    // Le foto tolte da qualcun altro spariscono anche di qui.
    let cambiato = false;
    for (const g of gruppi) {
      if (!g.photo && cache.delete(g.id)) cambiato = true;
    }
    if (cambiato) {
      scriviSuDisco();
      avvisa();
    }
    if (daFare.length === 0) return;

    let vivo = true;
    void decryptGroupPhotos(daFare)
      .then((m) => {
        if (!vivo || m.size === 0) return;
        for (const g of daFare) {
          const url = m.get(g.id);
          if (url && g.photo) cache.set(g.id, { enc: g.photo, url });
        }
        scriviSuDisco();
        avvisa();
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
    // `firma` riassume `gruppi`: metterci l'array farebbe ripartire l'effetto a
    // ogni render, e ogni giro costa l'apertura di una chiave di gruppo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  // Ricostruita a ogni render e non memoizzata: sono al massimo una manciata
  // di voci, e una `useMemo` qui vorrebbe dire inventarsi una dipendenza che
  // rappresenti «la cache è cambiata» — cioè un secondo stato da tenere
  // allineato per risparmiare cinque `Map.get`.
  const out = new Map<string, string>();
  for (const g of gruppi) {
    const v = cache.get(g.id);
    if (v && v.enc === g.photo) out.set(g.id, v.url);
  }
  return out;
}
