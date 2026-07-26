// =============================================================================
// pwned-password.ts — rifiuta le password già comparse in violazioni note
// =============================================================================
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
// requisito minimo (8 caratteri) resta comunque applicato.
//
// Isomorfo: usa Web Crypto e fetch, disponibili sia nelle route server (Node)
// sia nel browser e nel WebView nativo — serve in entrambi, perché nell'app
// nativa la registrazione avviene lato client e non passa da /api/auth/signup.
// =============================================================================

const HIBP_RANGE_URL = "https://api.pwnedpasswords.com/range/";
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

    const res = await fetch(`${HIBP_RANGE_URL}${prefix}`, {
      headers: { "Add-Padding": "true" }, // risposte di lunghezza uniforme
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
