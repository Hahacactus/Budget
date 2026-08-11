// =============================================================================
// auth-errors.ts — tradurre un errore di Supabase in una spiegazione onesta.
// =============================================================================
// Puro e senza dipendenze di proposito: è logica che sbaglia in silenzio —
// il codice funziona, l'utente legge la frase sbagliata e va per la strada
// sbagliata — e dentro un componente React non si potrebbe provare.
//
// Vive qui perché l'accesso NATIVO parla direttamente con supabase-js, mentre
// quello web passa dalle route handler: due strade, gli stessi codici, così i
// messaggi restano identici.
// =============================================================================

/** Quel poco che serve di un errore, da qualunque forma arrivi: una stringa,
 *  un `Error`, un `AuthError` di supabase, o un oggetto qualunque preso da un
 *  `catch`. Normalizzare qui evita di ripetere quei controlli a ogni chiamata. */
type Parts = { message: string; name: string; status?: number };

function parts(err: unknown): Parts {
  if (typeof err === "string") return { message: err, name: "" };
  if (err && typeof err === "object") {
    const e = err as { message?: unknown; name?: unknown; status?: unknown };
    return {
      message: typeof e.message === "string" ? e.message : "",
      name: typeof e.name === "string" ? e.name : "",
      status: typeof e.status === "number" ? e.status : undefined,
    };
  }
  return { message: "", name: "" };
}

/** Un errore di rete travestito da errore di credenziali. I testi cambiano fra
 *  WebView iOS («Load failed»), Android («Failed to fetch») e Node («fetch
 *  failed»), quindi si guardano tutte le varianti invece di fidarsi di una
 *  sola — ed è comunque solo la RETE DI RISERVA: il segnale buono è il nome
 *  dell'errore, vedi `codeForSupabaseError`. */
export function looksLikeNetworkError(message: string): boolean {
  const msg = message.toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("fetch failed") ||
    msg.includes("load failed") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("network error") ||
    // Il testo di NSURLErrorNotConnectedToInternet, che affiora su iOS.
    msg.includes("internet connection appears to be offline") ||
    msg.includes("connessione a internet")
  );
}

/** Il codice del messaggio da mostrare. Accetta l'errore INTERO, non il solo
 *  testo: è il nome a dire con certezza che la richiesta non è mai arrivata.
 *
 *  `offline` è ciò che dice il sistema operativo, e serve solo come ULTIMA
 *  spiegazione: se il server ha risposto, quello che ha detto vale di più.
 *  ⚠️ L'ordine non è estetico. Con `offline` messo davanti a tutto, una
 *  password sbagliata digitata nell'istante in cui la rete sfarfalla
 *  diventerebbe «sei senza connessione», e l'utente riproverebbe la stessa
 *  password all'infinito senza mai sapere che è quella il problema. */
export function codeForSupabaseError(err: unknown, offline = false): string {
  const { message, name, status } = parts(err);
  const msg = message.toLowerCase();

  // ⚠️ IL SEGNALE BUONO È IL NOME, NON IL TESTO. supabase-js marca
  // `AuthRetryableFetchError` ogni richiesta che non ha ottenuto risposta, e
  // con `status 0` non è nemmeno partita dal dispositivo. È identico su iOS,
  // Android e web, mentre il testo dell'errore lo scrive il WebView e cambia
  // da piattaforma a piattaforma — e in certe lingue non è nemmeno in inglese.
  // Riconoscere la rete assente dal solo testo era il difetto della prima
  // versione di questo file.
  if (name === "AuthRetryableFetchError" && (status === 0 || status === undefined)) {
    return "offline";
  }
  if (looksLikeNetworkError(msg)) return "offline";
  if (msg.includes("invalid login credentials")) return "invalid";
  if (msg.includes("email not confirmed")) return "unconfirmed";
  if (msg.includes("already registered")) return "exists";
  if (msg.includes("at least") || msg.includes("password should be")) return "weak";
  // ⚠️ Due limiti diversi, e confonderli fa arrabbiare chi non ha colpa.
  // «email rate limit exceeded» è il tetto di invio dell'SMTP: l'utente non ha
  // sbagliato nulla e riprovare fra un minuto non serve. Verificato nei log:
  // le password sbagliate rispondono 400, non 429.
  if (msg.includes("email rate limit") || msg.includes("over_email_send_rate_limit"))
    return "emailratelimit";
  if (msg.includes("rate limit") || msg.includes("too many")) return "ratelimit";
  // Il messaggio non dice niente di riconoscibile: se il telefono è senza rete,
  // quella è di gran lunga la spiegazione più probabile — ed è l'unica che
  // suggerisce all'utente qualcosa di utile da fare.
  return offline ? "offline" : "generic";
}
