// =============================================================================
// push.ts — consegna la fotografia al widget. Il lato sporco di `snapshot.ts`.
// =============================================================================
// Un metodo solo verso il nativo: scrivi questo JSON dove il widget lo trova, e
// digli di ridisegnarsi. Tutto il resto — cosa ci va dentro, e perché così poco
// — sta in `snapshot.ts`.
//
// Su web e su Android `registerPlugin` restituisce un proxy che lancia "not
// implemented": si invoca solo da nativo e comunque sotto try/catch. Un widget
// che non si aggiorna non è un errore da mostrare a nessuno, quindi qui non si
// alza mai niente verso l'alto.
// =============================================================================

import { registerPlugin } from "@capacitor/core";
import { isDesktop, isNative } from "../native";
import { getCurrency, getIntlLocale } from "../i18n/runtime";
import { t } from "../i18n/dictionaries";
import type { AppState } from "../types";
import { buildWidgetSnapshot } from "./snapshot";

interface WidgetBridgePlugin {
  /** Scrive la fotografia nel contenitore condiviso e ricarica le timeline. */
  sync(options: { json: string }): Promise<void>;
  /** Svuota il contenitore: il widget torna a "apri l'app". */
  clear(): Promise<void>;
  /** Ritira — UNA volta sola — la spesa lasciata da Siri, se c'è. */
  takePendingExpense(): Promise<{ amount?: number; vendor?: string }>;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>("WidgetBridge");

/** L'ultima fotografia consegnata, SENZA l'ora: serve a non ridisegnare i
 *  widget quando i numeri non sono cambiati.
 *
 *  ⚠️ Il filtro non poteva stare nelle sole dipendenze dell'effetto che chiama
 *  qui, com'era all'inizio. Quelle guardano l'IDENTITÀ degli array dello store,
 *  e lo store li sostituisce a ogni caricamento — un refresh al ritorno in primo
 *  piano, un evento realtime, un pull — anche quando dentro c'è esattamente la
 *  stessa roba. Ogni sostituzione faceva scattare un `reloadAllTimelines()`, e
 *  ogni ricarica ridisegna TUTTI i widget in home: con tre widget aggiunti alla
 *  stessa schermata si vedeva scattare (segnalato il 12 agosto). Qui il
 *  confronto è sul contenuto, che è l'unica cosa che conta davvero. */
let ultimaFotografia: string | null = null;

/** Calcola la fotografia adesso e la consegna al widget — se è cambiata. */
export async function pushWidgetSnapshot(state: AppState): Promise<void> {
  if (!isNative() || isDesktop()) return;
  try {
    const snapshot = buildWidgetSnapshot(state, new Date(), {
      locale: getIntlLocale(),
      currency: getCurrency(),
      // Tradotte QUI e spedite col resto: l'estensione non ha i18n, e prendere
      // la lingua dal telefono farebbe apparire un widget inglese accanto a
      // un'app italiana per chi ha scelto l'italiano su un telefono in inglese.
      labels: {
        spent: t("widget.spent"),
        budget: t("widget.budget"),
        left: t("widget.left"),
        perDay: t("widget.perDay"),
        balance: t("widget.balance"),
        recent: t("widget.recent"),
        income: t("widget.income"),
        updated: t("widget.updated"),
        noBudget: t("widget.noBudget"),
      },
    });
    // `updatedAt` cambia a ogni chiamata per definizione: confrontarlo
    // renderebbe il controllo inutile. Fuori anche lui, quindi — e la
    // conseguenza è voluta: se i numeri non si muovono, l'ora sotto al widget
    // resta quella dell'ultima volta che si sono mossi. È più onesto del
    // contrario, perché è esattamente da allora che quei numeri sono veri.
    const { updatedAt: _, ...contenuto } = snapshot;
    const firma = JSON.stringify(contenuto);
    if (firma === ultimaFotografia) return;
    await WidgetBridge.sync({ json: JSON.stringify(snapshot) });
    ultimaFotografia = firma;
  } catch {
    // Plugin assente (build nativa vecchia), App Group non concesso, disco
    // pieno: in tutti i casi si resta con il widget di prima. Non è un errore
    // dell'utente e non ha una via d'azione, quindi non si dice.
  }
}

/** Svuota la fotografia. Va chiamata all'USCITA, e non è un dettaglio: senza,
 *  i numeri di chi esce restano sulla home del telefono, visibili al prossimo
 *  che accede — e sulla schermata di blocco perfino senza sbloccarlo. */
export async function clearWidgetSnapshot(): Promise<void> {
  if (!isNative() || isDesktop()) return;
  // Senza questo, chi esce e rientra con un altro account non vedrebbe
  // aggiornarsi i widget: la fotografia del precedente risulterebbe "già
  // consegnata" e la nuova, se per caso identica, verrebbe saltata.
  ultimaFotografia = null;
  try {
    await WidgetBridge.clear();
  } catch {
    /* best-effort */
  }
}

/** La spesa dettata a Siri, se ce n'è una in attesa.
 *
 *  ⚠️ Consumante: il nativo la cancella nel momento in cui la consegna. Deve
 *  esserlo — l'app viene riportata in primo piano molte volte, e un valore che
 *  resta lì riaprirebbe il modulo precompilato a ogni ritorno, con l'utente che
 *  non capisce da dove esca quel «12 € bar». */
export async function takeSiriExpense(): Promise<{
  amount: number;
  vendor: string;
} | null> {
  if (!isNative() || isDesktop()) return null;
  try {
    const got = await WidgetBridge.takePendingExpense();
    if (typeof got?.amount !== "number" || !(got.amount > 0)) return null;
    return { amount: got.amount, vendor: got.vendor?.trim() || "" };
  } catch {
    return null;
  }
}
