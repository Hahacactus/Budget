// =============================================================================
// native-credentials.ts — credenziali nel GESTORE PASSWORD DI SISTEMA (nativo)
// =============================================================================
// L'app è associata al dominio web (entitlement `webcredentials:` + AASA su
// public/.well-known/) quindi le credenziali vivono nel posto standard:
// l'app Password / Portachiavi iCloud, agganciate al dominio — esattamente
// come per qualunque app o sito. Stessa password su iPhone, Safari e Mac.
//
//  - requestSavedCredential(): foglio DI SISTEMA "scegli una password
//    salvata" (lo stesso di tutte le app) → {email, password} o null.
//  - saveSharedCredential(): salva/aggiorna la credenziale nel Portachiavi
//    associato al dominio (il sistema chiede conferma all'utente).
//  - removeSharedCredential(): la elimina (es. account cancellato).
//
// Il vecchio flusso Keychain privato (@capgo/capacitor-native-biometric,
// invisibile all'app Password) è stato RIMOSSO su richiesta esplicita:
// resta solo una pulizia one-shot della voce legacy.
//
// Solo NATIVO: sul web il password manager del browser funziona già da solo
// (form POST nativo, vedi src/app/login/page.tsx).
// =============================================================================

import { registerPlugin } from "@capacitor/core";
import { NativeBiometric } from "@capgo/capacitor-native-biometric";
import { isNative, REMOTE_BASE } from "./native";

interface SharedWebCredentialsPlugin {
  request(): Promise<{ username: string; password: string }>;
  save(opts: {
    domain: string;
    username: string;
    password: string;
  }): Promise<void>;
  remove(opts: { domain: string; username: string }): Promise<void>;
}

// Plugin LOCALE (ios/App/App/SharedWebCredentialsPlugin.swift), registrato in
// MainViewController.capacitorDidLoad().
const SharedWebCredentials = registerPlugin<SharedWebCredentialsPlugin>(
  "SharedWebCredentials"
);

/** Dominio a cui sono associate le credenziali (lo stesso dell'AASA). */
const CREDENTIAL_DOMAIN = new URL(REMOTE_BASE).hostname;

// Voce del vecchio flusso Keychain privato, da ripulire una tantum.
const LEGACY_KEYCHAIN_SERVER = "app.iVault.login";

async function cleanupLegacyKeychain(): Promise<void> {
  try {
    await NativeBiometric.deleteCredentials({ server: LEGACY_KEYCHAIN_SERVER });
  } catch {
    /* mai esistita: ok */
  }
}

/** Presenta il foglio di sistema con le password salvate per il dominio.
 *  null se l'utente annulla o non c'è nessuna credenziale salvata. */
export async function requestSavedCredential(): Promise<{
  email: string;
  password: string;
} | null> {
  if (!isNative()) return null;
  try {
    const res = await SharedWebCredentials.request();
    if (!res?.username || !res?.password) return null;
    return { email: res.username, password: res.password };
  } catch {
    return null; // canceled / nessuna credenziale → il form manuale resta lì
  }
}

/** Salva (o aggiorna) la credenziale nel gestore password di sistema,
 *  associata al dominio. Best-effort: il login non dipende da questo. */
export async function saveSharedCredential(
  email: string,
  password: string
): Promise<void> {
  if (!isNative() || !email || !password) return;
  try {
    await SharedWebCredentials.save({
      domain: CREDENTIAL_DOMAIN,
      username: email,
      password,
    });
  } catch (e) {
    // Tipico: AASA non ancora propagato dalla CDN Apple, o rifiuto utente.
    console.warn("[credentials] salvataggio nel gestore di sistema fallito:", e);
  }
  void cleanupLegacyKeychain();
}

/** Elimina la credenziale dal gestore di sistema (account eliminato). */
export async function removeSharedCredential(email: string): Promise<void> {
  if (!isNative() || !email) return;
  try {
    await SharedWebCredentials.remove({
      domain: CREDENTIAL_DOMAIN,
      username: email,
    });
  } catch {
    /* best-effort */
  }
  void cleanupLegacyKeychain();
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
