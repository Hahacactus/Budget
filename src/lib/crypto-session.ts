// =============================================================================
// crypto-session.ts — le chiavi vive della sessione: creazione, sblocco, cache
// =============================================================================
// `crypto.ts` sa fare la matematica ma non sa nulla di utenti, database o
// dispositivi. Qui c'è il contorno: da dove arrivano le chiavi, dove restano
// mentre l'app è aperta, e dove sopravvivono fra un avvio e l'altro.
//
// I TRE MOMENTI
//
//   1. REGISTRAZIONE — si generano chiave personale e coppia RSA, si incartano
//      con la password e si depositano in `user_keys`. È l'unico momento in cui
//      esistono chiavi che il server non ha ancora visto (incartate).
//
//   2. ACCESSO — si scarica la riga, si aprono gli involucri con la password,
//      si tengono in memoria e si mette una copia nel Keychain.
//
//   3. AVVII SUCCESSIVI — la chiave si legge dal Keychain e la password non
//      serve. È solo una cache: la verità resta l'involucro sul server.
//
// ⚠️ IL PUNTO CHE FA MALE — LA PASSWORD DIMENTICATA.
// L'involucro si apre solo con la password che l'ha chiuso, quindi un reset via
// email rimette dentro l'account ma NON restituisce la chiave. Tre reti, in
// ordine di solidità — nessuna sostituisce le altre:
//
//   1. `rewrapWithOldPassword`  l'utente esibisce la VECCHIA password. Non
//      dipende da niente: funziona su qualunque dispositivo, anche appena
//      installato. Per questo il cambio password deve CHIEDERLA, invece di
//      fidarsi della sessione attiva.
//   2. `rewrapForNewPassword`   ripiego per il reset via email: funziona solo
//      da un dispositivo dove l'app è ancora sbloccata (chiave in memoria o
//      nel Keychain).
//   3. `unlockWithRecoveryCode` l'ultima rete, per chi ha generato il codice.
//      Facoltativo e nascosto nelle impostazioni: chi non lo cerca non deve
//      nemmeno sapere che esiste.
//
// Chi non ha nessuna delle tre perde i dati, e non c'è modo di aiutarlo: è il
// prezzo della cifratura end-to-end, e va detto all'utente PRIMA, non dopo.
//
// La chiave NON passa mai da localStorage né dalle Capacitor Preferences: su
// iOS quelle sono NSUserDefaults, cioè un plist che finisce nei backup. Il
// Keychain (e su Android il Keystore) è l'unico posto adatto.
// =============================================================================

import { NativeBiometric } from "@capgo/capacitor-native-biometric";
import { markBoot } from "./boot-trace";
import {
  generateDek,
  generateUserKeyPair,
  wrapDek,
  unwrapDek,
  wrapPrivateKey,
  unwrapPrivateKey,
  exportPublicKey,
  exportDek,
  importDek,
  generateRecoveryCode,
  wrapDekWithRecoveryCode,
  unwrapDekWithRecoveryCode,
  wrapPrivateKeyWithRecoveryCode,
  unwrapPrivateKeyWithRecoveryCode,
  exportPrivateKeyRaw,
  importPrivateKeyRaw,
} from "./crypto";
import { isNative } from "./native";

/** Chiavi aperte della sessione corrente.
 *
 *  `privateKey` e `publicKeyB64` sono NULL quando la sessione è stata ripresa
 *  dal Keychain: là dentro c'è solo la chiave personale. Modellarlo nel tipo,
 *  invece di far finta che ci sia sempre, obbliga chi usa la condivisione a
 *  gestire il caso "sbloccato ma senza coppia RSA" — che altrimenti sarebbe un
 *  crash a runtime nel punto più scomodo. */
export type KeySession = {
  /** Cifra ciò che non si condivide: categorie, budget, memoria scansioni. */
  personal: CryptoKey;
  /** Riceve le chiavi che altri condividono con noi. */
  privateKey: CryptoKey | null;
  /** La nostra, in forma trasmissibile: gli altri la usano per incartare. */
  publicKeyB64: string | null;
};

/** `true` se la sessione può anche accettare condivisioni, non solo leggere i
 *  propri dati. Chi mostra l'interfaccia dei gruppi deve controllarlo. */
export function canReceiveShares(): boolean {
  return session?.privateKey != null;
}

/** Ciò che vive nella riga `user_keys`. I campi `recovery_*` sono una SECONDA
 *  copia degli involucri, chiusa con il codice di recupero invece che con la
 *  password. Null per chi non l'ha mai generato, che è il caso normale. */
export type StoredKeys = {
  wrapped_dek: string;
  public_key: string | null;
  wrapped_private_key: string | null;
  recovery_wrapped_dek?: string | null;
  recovery_wrapped_private_key?: string | null;
};

// -----------------------------------------------------------------------------
// Stato in memoria
// -----------------------------------------------------------------------------
// Volutamente un modulo-singleton e non un contesto React: le chiavi servono
// anche allo strato di storage, che gira fuori dall'albero dei componenti.

let session: KeySession | null = null;

export function getKeySession(): KeySession | null {
  return session;
}

export function isUnlocked(): boolean {
  return session !== null;
}

/** Dimentica le chiavi in memoria. Da chiamare al logout, INSIEME a
 *  `forgetDeviceKey()` se si vuole che il prossimo avvio richieda la password. */
export function lock(): void {
  session = null;
}

// -----------------------------------------------------------------------------
// 1. Registrazione
// -----------------------------------------------------------------------------

/** Genera le chiavi di un utente nuovo e restituisce ciò che va scritto in
 *  `user_keys`. Non tocca la rete: chi chiama decide come scriverlo, così
 *  questo modulo resta provabile senza un database. */
export async function provisionKeys(password: string): Promise<{
  stored: StoredKeys;
  session: KeySession;
}> {
  markBoot("prov:dek");
  const personal = await generateDek();
  markBoot("prov:rsa");
  const pair = await generateUserKeyPair();
  const publicKeyB64 = await exportPublicKey(pair.publicKey);

  markBoot("prov:incarto");
  const stored: StoredKeys = {
    wrapped_dek: await wrapDek(personal, password),
    public_key: publicKeyB64,
    wrapped_private_key: await wrapPrivateKey(pair.privateKey, password),
  };
  const s: KeySession = { personal, privateKey: pair.privateKey, publicKeyB64 };
  session = s;
  markBoot("prov:keystore");
  await rememberDeviceKey(personal, pair.privateKey);
  markBoot("prov:fatto");
  return { stored, session: s };
}

// -----------------------------------------------------------------------------
// 2. Accesso con password
// -----------------------------------------------------------------------------

/** Apre gli involucri e attiva la sessione.
 *
 *  Se la riga non ha ancora la coppia RSA (creata prima che la condivisione
 *  cifrata esistesse) la genera al volo e restituisce l'aggiornamento da
 *  scrivere: così le righe vecchie si completano da sole al primo accesso,
 *  senza una migrazione dedicata.
 *
 *  Lancia "Password errata" se l'involucro non si apre — ed è anche il modo di
 *  verificare la password senza che il server ne sappia niente. */
export async function unlockWithPassword(
  stored: StoredKeys,
  password: string
): Promise<{ session: KeySession; upgrade: Partial<StoredKeys> | null }> {
  const personal = await unwrapDek(stored.wrapped_dek, password);

  let upgrade: Partial<StoredKeys> | null = null;
  let privateKey: CryptoKey;
  let publicKeyB64: string;

  if (stored.public_key && stored.wrapped_private_key) {
    privateKey = await unwrapPrivateKey(stored.wrapped_private_key, password);
    publicKeyB64 = stored.public_key;
  } else {
    const pair = await generateUserKeyPair();
    privateKey = pair.privateKey;
    publicKeyB64 = await exportPublicKey(pair.publicKey);
    upgrade = {
      public_key: publicKeyB64,
      wrapped_private_key: await wrapPrivateKey(pair.privateKey, password),
    };
  }

  const s: KeySession = { personal, privateKey, publicKeyB64 };
  session = s;
  await rememberDeviceKey(personal, privateKey);
  return { session: s, upgrade };
}

/** Cambio password: re-incarta le chiavi già aperte, senza toccare i dati.
 *  Richiede una sessione sbloccata — è proprio il vincolo che rende impossibile
 *  "recuperare" i dati con un reset via email. */
export async function rewrapForNewPassword(
  newPassword: string
): Promise<Pick<StoredKeys, "wrapped_dek" | "wrapped_private_key">> {
  if (!session) throw new Error("Chiavi bloccate: impossibile cambiare password");
  // Senza la coppia RSA (sessione ripresa dal Keychain) si re-incarta la sola
  // chiave personale: re-incartare `null` cancellerebbe la chiave privata dal
  // server, e con lei ogni condivisione ricevuta.
  return {
    wrapped_dek: await wrapDek(session.personal, newPassword),
    wrapped_private_key: session.privateKey
      ? await wrapPrivateKey(session.privateKey, newPassword)
      : null,
  };
}

/** Cambio password fatto BENE: si esibisce la vecchia, si riaprono gli
 *  involucri con quella, si richiudono con la nuova.
 *
 *  È la strada migliore delle tre, perché non dipende da niente: non dal
 *  Keychain, non dal fatto che l'app sia sbloccata, non dal fatto che l'utente
 *  si sia ricordato di generare un codice di recupero. Se sa la vecchia
 *  password, i dati si salvano — su qualunque dispositivo, anche appena
 *  installato.
 *
 *  Per questo il cambio password deve CHIEDERE la vecchia, e non limitarsi a
 *  fidarsi della sessione attiva. */
export async function rewrapWithOldPassword(
  stored: StoredKeys,
  oldPassword: string,
  newPassword: string
): Promise<Pick<StoredKeys, "wrapped_dek" | "wrapped_private_key">> {
  const personal = await unwrapDek(stored.wrapped_dek, oldPassword);
  const privateKey = stored.wrapped_private_key
    ? await unwrapPrivateKey(stored.wrapped_private_key, oldPassword)
    : null;
  return {
    wrapped_dek: await wrapDek(personal, newPassword),
    wrapped_private_key: privateKey
      ? await wrapPrivateKey(privateKey, newPassword)
      : null,
  };
}

// -----------------------------------------------------------------------------
// 2-bis. Codice di recupero — l'ultima rete
// -----------------------------------------------------------------------------
// Copre il solo caso che nient'altro copre: password dimenticata E nessun
// dispositivo dove l'app sia ancora sbloccata.
//
// Volutamente FACOLTATIVO e non proposto alla registrazione: chi non lo cerca
// non deve nemmeno sapere che esiste. Chi ci tiene lo trova nelle impostazioni.

/** Genera il codice e gli involucri di recupero. Il codice torna UNA volta:
 *  va mostrato all'utente e non conservato da nessuna parte, né qui né sul
 *  server — altrimenti chiunque legga il database aprirebbe tutto. */
export async function createRecoveryCode(): Promise<{
  code: string;
  stored: Pick<StoredKeys, "recovery_wrapped_dek" | "recovery_wrapped_private_key">;
}> {
  if (!session) throw new Error("Chiavi bloccate: impossibile creare il codice");
  const code = generateRecoveryCode();
  return {
    code,
    stored: {
      recovery_wrapped_dek: await wrapDekWithRecoveryCode(session.personal, code),
      recovery_wrapped_private_key: session.privateKey
        ? await wrapPrivateKeyWithRecoveryCode(session.privateKey, code)
        : null,
    },
  };
}

/** Sblocco col codice, dopo un reset password. Attiva la sessione ma NON
 *  aggiorna gli involucri: chi chiama deve poi richiuderli con la password
 *  nuova, altrimenti al prossimo accesso servirebbe di nuovo il codice. */
export async function unlockWithRecoveryCode(
  stored: StoredKeys,
  code: string
): Promise<KeySession> {
  if (!stored.recovery_wrapped_dek) {
    throw new Error("Nessun codice di recupero impostato per questo account");
  }
  const personal = await unwrapDekWithRecoveryCode(stored.recovery_wrapped_dek, code);
  const privateKey = stored.recovery_wrapped_private_key
    ? await unwrapPrivateKeyWithRecoveryCode(stored.recovery_wrapped_private_key, code)
    : null;
  const s: KeySession = { personal, privateKey, publicKeyB64: stored.public_key };
  session = s;
  await rememberDeviceKey(personal, privateKey);
  return s;
}

// -----------------------------------------------------------------------------
// 3. Cache sul dispositivo (Keychain iOS / Keystore Android)
// -----------------------------------------------------------------------------
// Solo la chiave PERSONALE finisce qui: è quella che serve a mostrare i propri
// dati al riavvio. La chiave privata RSA no — serve solo quando si accettano
// condivisioni nuove, e quello è un momento in cui la password è già stata
// chiesta. Meno materiale in cache, meno superficie.
//
// Il Keychain è una CACHE, non un backup: la verità è l'involucro sul server,
// apribile con la password da qualunque dispositivo. Perderlo (reinstallazione,
// telefono nuovo) costa una digitazione della password, non i dati.

const KEYCHAIN_SERVER = "app.budgetbase.e2ee";
// ⚠️ Server SEPARATO, non un secondo `username`: il plugin restituisce una
// sola coppia per server, e infilarcene due significa perderne una.
const KEYCHAIN_SERVER_RSA = "app.budgetbase.e2ee.rsa";

async function rememberDeviceKey(
  personal: CryptoKey,
  privateKey?: CryptoKey | null
): Promise<void> {
  if (!isNative()) return; // sul web non esiste un posto sicuro dove metterla
  try {
    await NativeBiometric.setCredentials({
      server: KEYCHAIN_SERVER,
      username: "personal",
      password: await exportDek(personal),
    });
  } catch {
    // Keychain non disponibile: si continua, l'utente ridigiterà la password
    // al prossimo avvio. Non è un motivo per bloccare l'accesso ora.
  }
  // ⚠️ ANCHE LA COPPIA RSA, e la ragione è cambiata sul campo. Prima si diceva:
  // «serve solo per accettare condivisioni nuove, e lì la password è appena
  // stata chiesta». Falso: ricevere la chiave di un gruppo È accettare una
  // condivisione, e capita quando l'altro membro apre l'app — mesi dopo il tuo
  // ultimo accesso digitato. Senza questa copia, chi riceve una chiave di
  // gruppo non riesce ad aprirla e la condivisione resta ferma per sempre.
  //
  // Il rischio aggiunto è piccolo: nel Keychain c'è già la chiave personale,
  // che apre tutto ciò che possiedi. Questa apre solo ciò che ti viene
  // consegnato.
  if (!privateKey) return;
  try {
    await NativeBiometric.setCredentials({
      server: KEYCHAIN_SERVER_RSA,
      username: "rsa",
      password: await exportPrivateKeyRaw(privateKey),
    });
  } catch {
    /* come sopra: si riprova al prossimo accesso con password */
  }
}

/** Riattiva la sessione senza password, se la chiave è ancora sul dispositivo.
 *  Restituisce `false` se non c'è: il chiamante chiederà la password.
 *
 *  Riporta in vita anche la coppia RSA, se sul dispositivo c'è: senza, chi
 *  riceve la chiave di un gruppo non riuscirebbe ad aprirla finché non
 *  rientra digitando la password — e la condivisione resterebbe ferma senza
 *  che nessuno capisca perché. */
export async function unlockFromDevice(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const cred = await NativeBiometric.getCredentials({ server: KEYCHAIN_SERVER });
    if (!cred?.password) return false;
    const personal = await importDek(cred.password);
    let privateKey: CryptoKey | null = null;
    try {
      const rsa = await NativeBiometric.getCredentials({ server: KEYCHAIN_SERVER_RSA });
      if (rsa?.password) privateKey = await importPrivateKeyRaw(rsa.password);
    } catch {
      // Assente (sessione nata prima di questa cache): si recupera al primo
      // accesso con password.
    }
    session = { personal, privateKey, publicKeyB64: null };
    return true;
  } catch {
    return false;
  }
}

/** Cancella la chiave dal dispositivo. Da chiamare al logout: senza, i dati
 *  locali del prossimo utente sarebbero decifrabili con la chiave del
 *  precedente. */
export async function forgetDeviceKey(): Promise<void> {
  if (!isNative()) return;
  for (const server of [KEYCHAIN_SERVER, KEYCHAIN_SERVER_RSA]) {
    try {
      await NativeBiometric.deleteCredentials({ server });
    } catch {
      /* già assente: niente da fare */
    }
  }
}
