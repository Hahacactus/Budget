// =============================================================================
// group-errors.ts — dire cos'è andato storto in un'operazione sul gruppo.
// =============================================================================
// Puro e senza dipendenze, come `auth-errors.ts` e per lo stesso motivo: è
// logica che sbaglia in SILENZIO. Il codice gira, l'utente legge la frase
// sbagliata e prova il rimedio sbagliato — «ricontrolla il codice» quando
// invece doveva farsene mandare uno nuovo.
//
// ⚠️ **I gruppi sono l'unica parte dell'app che non funziona offline**: non
// entrano nel sync, ogni operazione è una chiamata di rete. Senza questa mappa
// un'uscita dal gruppo fatta in ascensore mostrava il messaggio grezzo del
// WebView («Load failed»), che non dice a nessuno di riprovare con la rete.
// =============================================================================

import { looksLikeNetworkError } from "@/lib/auth-errors";

export type GroupErrorCode =
  | "offline"
  | "keypending"
  | "expired"
  | "invalidcode"
  | "notowner"
  | "notauth"
  | "generic";

function parts(err: unknown): { message: string; name: string } {
  if (typeof err === "string") return { message: err, name: "" };
  if (err && typeof err === "object") {
    const e = err as { message?: unknown; name?: unknown };
    return {
      message: typeof e.message === "string" ? e.message : "",
      name: typeof e.name === "string" ? e.name : "",
    };
  }
  return { message: "", name: "" };
}

/** Il codice del messaggio da mostrare per un errore di gruppo.
 *
 *  ⚠️ L'ordine è lo stesso di `codeForSupabaseError` e per la stessa ragione:
 *  **se il server ha risposto, vince quello che ha detto**. `offline` come
 *  prima ipotesi trasformerebbe un codice scaduto in «sei senza connessione»,
 *  e chi lo legge riproverebbe lo stesso codice morto finché non si arrende. */
export function codeForGroupError(err: unknown, offline = false): GroupErrorCode {
  const { message, name } = parts(err);
  const msg = message.toLowerCase();

  // Il nome prima del testo: è l'unico segnale identico su iOS, Android e web.
  if (name === "AuthRetryableFetchError") return "offline";
  if (looksLikeNetworkError(msg)) return "offline";

  // 🔴 **La chiave di gruppo che non è ancora arrivata NON è un guasto**, e
  // dirlo «non è riuscito, riprova» manda a ripetere all'infinito un gesto che
  // non può funzionare: la chiave la incarta un ALTRO membro, e arriva quando
  // quello apre l'app. Prima cadeva in «generic» ed è cosí che una modifica
  // alla foto del gruppo diventava un'«operazione non riuscita» senza motivo.
  if (name === "GroupKeyPendingError") return "keypending";

  // I messaggi che sollevano le funzioni SQL (supabase_groups.sql e
  // supabase_group_invite_expiry.sql). Sono stringhe nostre, non testi di
  // Postgres: cambiarle lì significa cambiarle qui.
  if (msg.includes("invite code expired")) return "expired";
  if (msg.includes("invalid invite code")) return "invalidcode";
  if (msg.includes("only the owner")) return "notowner";
  if (msg.includes("not authenticated")) return "notauth";

  return offline ? "offline" : "generic";
}

/** La chiave i18n del titolo, per il toast. */
export function groupErrorKey(code: GroupErrorCode): string {
  return `sharing.err.${code}`;
}
