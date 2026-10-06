// =============================================================================
// pwned-password.ts — politica delle password + rifiuto di quelle già violate
// =============================================================================

/**
 * Lunghezza minima della password. **Unico punto di verità**: prima il numero
 * era ripetuto in sei file e nei dizionari, e cambiarlo significava trovarli
 * tutti.
 *
 * 12 e non 8 perché è la leva più efficace che esista qui: ogni carattere in
 * più moltiplica per ~40-90 volte il costo di indovinare offline. Passare da 8
 * a 12 vale, da solo, più di qualsiasi cambio di algoritmo di derivazione —
 * incluso il passaggio da PBKDF2 ad Argon2id, che costerebbe una dipendenza
 * WASM e 64 MB di memoria a ogni accesso (vedi `crypto.ts`).
 *
 * ⚠️ NESSUNA regola di composizione (maiuscole, cifre, simboli obbligatori),
 * ed è una scelta, non una dimenticanza. Il NIST le ha ritirate dalle proprie
 * linee guida (SP 800-63B) perché in pratica producono password *peggiori*:
 * obbligato a mettere un simbolo, l'utente scrive `Password1!` — che soddisfa
 * ogni regola ed è tra le prime provate in qualunque attacco a dizionario.
 * Quello che funziona davvero è lunghezza + controllo delle password già
 * violate, che è esattamente ciò che fa questo file.
 */
export const MIN_PASSWORD_LENGTH = 12;

// Sostituisce la funzione "Leaked password protection" di Supabase, che è
// disponibile solo sul piano Pro. Stessa fonte dati (HaveIBeenPwned), gratuita
// e senza chiave API.
//
// PRIVACY — k-anonymity: la password NON viene mai inviata a nessuno. Si calcola
// lo SHA-1 in locale e si spediscono solo i PRIMI 5 caratteri esadecimali
// dell'impronta. Il servizio risponde con tutte le impronte che iniziano così
// (centinaia), e il confronto finale avviene qui: chi riceve la richiesta non
// può sapere quale password stiamo verificando, né a quale account appartenga.
//
// FAIL-OPEN deliberato: se il servizio è irraggiungibile o lento, la
// registrazione PROCEDE. Un controllo di robustezza non deve poter bloccare
// l'accesso al proprio budget quando una dipendenza esterna ha problemi; il
// requisito minimo di lunghezza resta comunque applicato.
//
// La richiesta passa dal nostro sito (worker/index.mjs), non va dritta a HIBP:
// così HIBP vede l'indirizzo di Cloudflare e non quello del telefono, e non
// riceve nessun dato personale (audit del 6 ottobre 2026).
// =============================================================================

// Stessa base di `REMOTE_BASE` (native.ts), scritta qui per non tirarsi dietro
// Capacitor: il test (scripts/test-pwned-password.ts) gira in Node.
const HIBP_RANGE_URL = `${process.env.NEXT_PUBLIC_REMOTE_BASE ?? "https://budgetbase.it"}/api/pwned/`;
const TIMEOUT_MS = 3000;

/** SHA-1 della password in esadecimale MAIUSCOLO (formato atteso da HIBP). */
async function sha1Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/**
 * true = la password compare in violazioni note e va rifiutata.
 * false = non risulta compromessa OPPURE non è stato possibile verificarlo
 * (vedi fail-open sopra): in entrambi i casi la registrazione può proseguire.
 */
export async function isPasswordPwned(password: string): Promise<boolean> {
  if (!password) return false;
  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);

    // Add-Padding (risposte di lunghezza uniforme) lo aggiunge il Worker: qui
    // un header in più costringerebbe l'app a una richiesta preliminare CORS.
    const res = await fetch(`${HIBP_RANGE_URL}${prefix}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return false;

    const body = await res.text();
    // Ogni riga è "SUFFISSO:CONTEGGIO". Con Add-Padding arrivano anche righe
    // fittizie con conteggio 0, da ignorare.
    for (const line of body.split("\n")) {
      const [lineSuffix, count] = line.trim().split(":");
      if (lineSuffix === suffix && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false; // fail-open: mai bloccare per un problema di rete
  }
}
