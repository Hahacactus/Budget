"use client";

// =============================================================================
// siri-inbox-handler.tsx — «Ehi Siri, aggiungi 12 euro bar» finisce nel modulo.
// =============================================================================
// Siri non può scrivere un movimento da sé, e non è una limitazione di comodo:
// l'importo va cifrato con la chiave del conto, che vive nell'app e nasce dalla
// password dell'utente. Una scorciatoia che scrivesse davvero dovrebbe portarsi
// dietro le chiavi, e allora non sarebbe più cifratura end-to-end.
//
// Quindi la scorciatoia deposita importo e fornitore nel contenitore condiviso
// e apre l'app; questo componente li ritira e apre il modulo già compilato.
// L'utente tocca Salva e il movimento entra per la strada normale — cifrato,
// con la sua categoria, sul conto giusto.
//
// ⚠️ Il ritiro va tentato SIA al montaggio SIA al ritorno in primo piano.
// È la stessa trappola dei link universali già pagata in `deep-link-handler`:
// ad app CHIUSA la scorciatoia la fa partire, e il montaggio è l'unico momento
// in cui si può guardare; ad app già aperta il montaggio è avvenuto mesi fa e
// l'unico segnale è il ritorno in primo piano. Con uno solo dei due, metà delle
// volte l'app si apre e non succede niente.
// =============================================================================

import * as React from "react";
import { useRouter } from "next/navigation";
import { isDesktop, isNative } from "@/lib/native";
import { takeSiriExpense } from "@/lib/widget/push";

/** Il passaggio di consegne fra qui e il modulo dei movimenti. One-shot: chi lo
 *  legge lo cancella.
 *
 *  ⚠️ Via `localStorage` e non nella query, per la trappola già nota del
 *  WebView: la query si perde nel cambio pagina, e qui si porterebbe via
 *  l'importo lasciando il modulo vuoto — cioè esattamente il lavoro che la
 *  scorciatoia doveva risparmiare. */
export const SIRI_EXPENSE_KEY = "familyvault.siri.expense";

export interface SiriExpense {
  amount: number;
  vendor: string;
}

/** Quello che Siri ha dettato, se c'è. Consumante: si legge una volta e sparisce. */
export function takePrefilledExpense(): SiriExpense | null {
  try {
    const raw = localStorage.getItem(SIRI_EXPENSE_KEY);
    if (!raw) return null;
    localStorage.removeItem(SIRI_EXPENSE_KEY);
    const parsed = JSON.parse(raw) as Partial<SiriExpense>;
    if (typeof parsed?.amount !== "number" || !(parsed.amount > 0)) return null;
    return { amount: parsed.amount, vendor: String(parsed.vendor ?? "") };
  } catch {
    return null;
  }
}

export function SiriInboxHandler() {
  const router = useRouter();

  React.useEffect(() => {
    if (!isNative() || isDesktop()) return;
    let cancelled = false;
    let remove: (() => void) | undefined;

    const drain = async () => {
      const expense = await takeSiriExpense();
      if (!expense || cancelled) return;
      try {
        localStorage.setItem(SIRI_EXPENSE_KEY, JSON.stringify(expense));
      } catch {
        // Storage pieno: si apre comunque il modulo, vuoto. Meglio del niente
        // assoluto, e l'utente vede che la scorciatoia ha fatto qualcosa.
      }
      // Il `siri=<istante>` non è decorativo: con l'app già aperta sui
      // movimenti, ripetere lo stesso indirizzo non cambierebbe nulla e la
      // pagina non si accorgerebbe della spesa appena dettata.
      router.push(`/transactions?new=1&siri=${Date.now()}`);
    };

    // ⚠️ Ad app CHIUSA c'è una corsa fra chi scrive e chi legge. La scorciatoia
    // deposita i valori mentre l'app si sta avviando, e il WebView + React ci
    // mettono un secondo abbondante a montare: quasi sempre si arriva dopo, ma
    // "quasi sempre" qui significa che ogni tanto l'app si apre e non succede
    // niente, senza che l'utente possa capire perché. Tre tentativi ravvicinati
    // costano nulla — chi non trova niente esce subito — e coprono l'avvio
    // lento (telefono freddo, primo lancio dopo un aggiornamento).
    const retries = [0, 500, 1500].map((ms) =>
      window.setTimeout(() => void drain(), ms)
    );
    void (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appStateChange", ({ isActive }) => {
          if (isActive) void drain();
        });
        remove = () => void handle.remove();
      } catch {
        // Plugin assente: resta il ritiro al montaggio, che copre l'app chiusa
        // — il caso più comune per una scorciatoia vocale.
      }
    })();

    return () => {
      cancelled = true;
      retries.forEach((t) => window.clearTimeout(t));
      remove?.();
    };
  }, [router]);

  return null;
}
