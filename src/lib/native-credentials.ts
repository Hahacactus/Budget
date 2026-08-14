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
  diagnose(opts: { domain: string }): Promise<{
    profilePresent: boolean;
    domainInProfile: boolean;
    bundleId: string;
  }>;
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
// Email gia' proposte al gestore su QUESTO dispositivo. Senza, ogni accesso
// riproponeva "Vuoi salvare la password?" e l'utente si ritrovava la lista
// piena di doppioni (misurato: 12 voci per 3 indirizzi).
const OFFERED_KEY = "familyvault.credentials.offered";

function alreadyOffered(email: string): boolean {
  try {
    const raw = window.localStorage.getItem(OFFERED_KEY);
    return raw ? (JSON.parse(raw) as string[]).includes(email) : false;
  } catch {
    return false;
  }
}

function rememberOffered(email: string): void {
  try {
    const raw = window.localStorage.getItem(OFFERED_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(email)) {
      list.push(email);
      window.localStorage.setItem(OFFERED_KEY, JSON.stringify(list));
    }
  } catch {
    /* storage negato: al massimo si riproporra' il salvataggio */
  }
}

/** Dimentica che una credenziale e' gia' stata proposta. Da chiamare quando la
 *  password CAMBIA: quella nuova va riproposta al gestore, altrimenti resterebbe
 *  salvata la vecchia. */
export function forgetOfferedCredential(email: string): void {
  try {
    const raw = window.localStorage.getItem(OFFERED_KEY);
    if (!raw) return;
    const list = (JSON.parse(raw) as string[]).filter(
      (e) => e !== normalizeEmail(email)
    );
    window.localStorage.setItem(OFFERED_KEY, JSON.stringify(list));
  } catch {
    /* niente da fare */
  }
}

/** iOS distingue `Mario@x.com` da `mario@x.com` e crea DUE voci per lo stesso
 *  account. Le email non sono sensibili alle maiuscole: si normalizza sempre. */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Salva la credenziale nel gestore di sistema.
 *
 * ⚠️ Chiede conferma all'utente, quindi NON va invocata a ogni accesso: iOS
 * mostrerebbe il foglio "Vuoi salvare la password?" ogni volta, e ogni "Salva"
 * puo' aggiungere una voce invece di aggiornarla. Il marcatore `offered` fa in
 * modo che si proponga una volta sola per indirizzo, su questo dispositivo.
 * `force` serve al cambio password, dove riproporre e' proprio cio' che si
 * vuole.
 */
export type SaveCredentialResult =
  | { ok: true }
  | { ok: false; reason: "notNative" | "skipped" | "failed"; detail?: string };

export async function saveSharedCredential(
  email: string,
  password: string,
  force = false
): Promise<SaveCredentialResult> {
  if (!isNative() || !email || !password) return { ok: false, reason: "notNative" };
  const username = normalizeEmail(email);
  if (!force && alreadyOffered(username)) return { ok: false, reason: "skipped" };
  try {
    await SharedWebCredentials.save({
      domain: CREDENTIAL_DOMAIN,
      username,
      password,
    });
    rememberOffered(username);
    void cleanupLegacyKeychain();
    return { ok: true };
  } catch (e) {
    // ⚠️ Prima qui c'era solo un `console.warn`, e nessuno legge la console di
    // un telefono: dal di fuori si vedeva solo che «la password non si salva
    // mai», senza un motivo e senza un modo di provarci di nuovo. Le cause
    // sono tutte fuori dal nostro codice — Portachiavi iCloud spento, AASA non
    // ancora propagato, profilo di firma senza Associated Domains — quindi il
    // messaggio dev'essere leggibile da chi può metterci mano.
    void cleanupLegacyKeychain();
    return {
      ok: false,
      reason: "failed",
      detail: e instanceof Error ? e.message : String(e),
    };
  }
}

/** Cosa vede DAVVERO l'app in esecuzione. Serve a distinguere i due mondi:
 *  un problema di FIRMA (l'app non ha l'entitlement, e allora non c'è niente da
 *  fare dal telefono) da un problema di DISPOSITIVO (Portachiavi iCloud spento).
 *  Senza, si continua a tentare al buio. */
export async function diagnoseCredentials(): Promise<{
  profilePresent: boolean;
  domainInProfile: boolean;
  bundleId: string;
  expectedDomain: string;
} | null> {
  if (!isNative()) return null;
  try {
    const d = await SharedWebCredentials.diagnose({ domain: CREDENTIAL_DOMAIN });
    return { ...d, expectedDomain: CREDENTIAL_DOMAIN };
  } catch {
    return null;
  }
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
