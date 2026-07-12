// =============================================================================
// native-credentials.ts — credenziali di login nel Keychain (app NATIVA)
// =============================================================================
// Nel WKWebView di Capacitor il password manager di iOS NON funziona: l'origin
// è `capacitor://localhost`, quindi niente suggerimento di password robuste,
// niente prompt "Vuoi salvare la password?" e niente AutoFill (limite della
// piattaforma: gli schemi custom non sono associabili a un dominio).
//
// Sostituiamo quel flusso con il Keychain di iOS via il plugin biometrico già
// in uso (@capgo/capacitor-native-biometric):
//  - al login/registrazione riusciti salviamo le credenziali nel Keychain
//    (voce protetta del dispositivo, MAI sincronizzata nel nostro cloud);
//  - al login successivo compare "Accedi con Face ID": verifica biometrica
//    (verifyBiometric) → lettura credenziali → signInWithPassword;
//  - in registrazione un bottone "Genera password sicura" rimpiazza il
//    suggerimento di Safari.
//
// Solo NATIVO: sul web resta il form POST nativo che i password manager dei
// browser riconoscono già (vedi src/app/login/page.tsx).
// =============================================================================

import { NativeBiometric } from "@capgo/capacitor-native-biometric";
import { isNative } from "./native";

// Identificatore della voce Keychain (parametro `server` del plugin). NON
// legarlo al dominio web: è una credenziale dell'app.
const KEYCHAIN_SERVER = "app.iVault.login";

/** Salva (sovrascrivendo) le credenziali di login nel Keychain. Best-effort. */
export async function saveLoginCredentials(
  email: string,
  password: string
): Promise<void> {
  if (!isNative() || !email || !password) return;
  try {
    await NativeBiometric.setCredentials({
      username: email,
      password,
      server: KEYCHAIN_SERVER,
    });
  } catch {
    /* best-effort: il login resta manuale */
  }
}

/** Legge le credenziali salvate, o null se assenti/errore.
 *  ATTENZIONE: la lettura in sé non chiede la biometria — chiamare PRIMA
 *  verifyBiometric() (src/lib/app-lock.ts) per il gate Face ID/Touch ID. */
export async function getLoginCredentials(): Promise<{
  email: string;
  password: string;
} | null> {
  if (!isNative()) return null;
  try {
    const creds = await NativeBiometric.getCredentials({
      server: KEYCHAIN_SERVER,
    });
    if (!creds?.username || !creds?.password) return null;
    return { email: creds.username, password: creds.password };
  } catch {
    return null; // nessuna voce salvata
  }
}

/** true se esiste una credenziale salvata (lettura silenziosa). */
export async function hasLoginCredentials(): Promise<boolean> {
  return (await getLoginCredentials()) !== null;
}

/** Rimuove le credenziali (eliminazione account, o password non più valida). */
export async function clearLoginCredentials(): Promise<void> {
  if (!isNative()) return;
  try {
    await NativeBiometric.deleteCredentials({ server: KEYCHAIN_SERVER });
  } catch {
    /* best-effort */
  }
}

// Alfabeto senza caratteri ambigui (0/O, 1/l/I) — la password si deve poter
// ricopiare a mano se serve.
const PWD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Genera una password robusta in stile Safari: 3 gruppi da 6 (~95 bit). */
export function generatePassword(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const chars = Array.from(
    bytes,
    (b) => PWD_ALPHABET[b % PWD_ALPHABET.length]
  );
  return [
    chars.slice(0, 6).join(""),
    chars.slice(6, 12).join(""),
    chars.slice(12, 18).join(""),
  ].join("-");
}
