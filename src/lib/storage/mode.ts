// =============================================================================
// mode.ts — dove vivono i dati: solo sul dispositivo, oppure anche nel cloud.
// =============================================================================
// Punto di verità UNICO della scelta. La legge `getRepository()` (che backend
// usare) e `AuthGate` (se serve un account). Nient'altro deve interpretarla.
//
// "local" NON è una modalità degradata: è la stessa app, con lo stesso
// LocalRepository che nel nativo fa già da sorgente di verità per l'UI. Quello
// che sparisce è il backend di sincronizzazione — e con lui l'account, la
// email, e qualunque dato dell'utente sui nostri server.
//
// ⚠️ Default "cloud" di proposito: chi ha già un account non deve accorgersi
// che questa chiave esiste. La modalità locale si sceglie, non si subisce.
// =============================================================================

export type StorageMode = "cloud" | "local";

/** Chiave `familyvault.*` come tutte le altre: il codename interno non si
 *  rinomina o si perdono i dati esistenti (vedi CLAUDE.md). */
const KEY = "familyvault.storage.mode";

/** Sincrona apposta: `getRepository()` non può essere async senza riscrivere
 *  ogni chiamante. Su SSR non c'è scelta da leggere e non c'è UI da servire:
 *  "cloud" è il default inerte. */
export function getStorageMode(): StorageMode {
  if (typeof window === "undefined") return "cloud";
  try {
    return window.localStorage.getItem(KEY) === "local" ? "local" : "cloud";
  } catch {
    // localStorage negato (Safari in navigazione privata, WebView bloccato):
    // meglio il comportamento storico che un crash all'avvio.
    return "cloud";
  }
}

export function isLocalOnly(): boolean {
  return getStorageMode() === "local";
}

/** Scrive la scelta. Chi la chiama DEVE poi passare da `resetRepository()`,
 *  perché il repository è memoizzato per tutta la vita della pagina. */
export function setStorageMode(mode: StorageMode): void {
  if (typeof window === "undefined") return;
  try {
    if (mode === "local") window.localStorage.setItem(KEY, "local");
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage negato: la scelta vale per la sessione corrente e basta */
  }
}
