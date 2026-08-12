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
import { isNative } from "../native";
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

/** Calcola la fotografia adesso e la consegna al widget.
 *
 *  Non fa da sé nessun controllo su "è cambiato qualcosa?": quel filtro sta
 *  dove ha senso, cioè nelle dipendenze dell'effetto che la chiama
 *  (`widget-sync.tsx`). Metterlo anche qui vorrebbe dire due memorie da tenere
 *  d'accordo per risparmiare la scrittura di trecento byte. */
export async function pushWidgetSnapshot(state: AppState): Promise<void> {
  if (!isNative()) return;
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
    await WidgetBridge.sync({ json: JSON.stringify(snapshot) });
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
  if (!isNative()) return;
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
  if (!isNative()) return null;
  try {
    const got = await WidgetBridge.takePendingExpense();
    if (typeof got?.amount !== "number" || !(got.amount > 0)) return null;
    return { amount: got.amount, vendor: got.vendor?.trim() || "" };
  } catch {
    return null;
  }
}
