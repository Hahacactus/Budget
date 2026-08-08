// scripts/test-crypto-session.ts — fixture del ciclo di vita delle chiavi.
// Eseguibile con Node 25 (type-stripping nativo + WebCrypto globale).
//
// Simula quello che succede davvero: un utente si registra, i suoi involucri
// finiscono in `user_keys`, e dopo si riaccede da un altro dispositivo avendo
// solo quella riga e la password. Le funzioni native (Keychain) non fanno nulla
// fuori dall'app, quindi qui si prova il percorso puro.

import {
  provisionKeys,
  unlockWithPassword,
  rewrapForNewPassword,
  getKeySession,
  isUnlocked,
  canReceiveShares,
  lock,
  type StoredKeys,
} from "../src/lib/crypto-session.ts";
import { encryptText, decryptText } from "../src/lib/crypto.ts";

let failures = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  } else {
    console.log(`ok   ${label}`);
  }
}
async function throws(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    failures++;
    console.error(`FAIL ${label}: doveva lanciare, non ha lanciato`);
  } catch {
    console.log(`ok   ${label}`);
  }
}

const PWD = "password-lunga-12ch";

// --- Registrazione ------------------------------------------------------------
lock();
eq("prima della registrazione: bloccato", isUnlocked(), false);

const { stored, session } = await provisionKeys(PWD);
eq("sbloccato dopo la registrazione", isUnlocked(), true);
eq("può ricevere condivisioni", canReceiveShares(), true);
eq("involucro personale presente", stored.wrapped_dek.length > 40, true);
eq("chiave pubblica presente", (stored.public_key ?? "").length > 100, true);
eq("chiave privata incartata", (stored.wrapped_private_key ?? "").length > 100, true);

// Nessuna chiave in chiaro deve comparire in ciò che finisce sul server.
const serialized = JSON.stringify(stored);
eq("il deposito non contiene 'BEGIN PRIVATE KEY'", serialized.includes("PRIVATE KEY"), false);

// --- Un dato cifrato con la chiave personale ---------------------------------
const nota = await encryptText("Bolletta luce 84,20", session.personal);

// --- Riaccesso altrove: solo la riga del database e la password --------------
lock();
eq("dopo lock: bloccato", isUnlocked(), false);
eq("nessuna sessione", getKeySession(), null);

const { session: s2, upgrade } = await unlockWithPassword(stored, PWD);
eq("nessun aggiornamento necessario", upgrade, null);
eq("legge il dato cifrato prima", await decryptText(nota, s2.personal), "Bolletta luce 84,20");
eq("ha ancora la chiave pubblica", s2.publicKeyB64, stored.public_key);

// --- Password sbagliata -------------------------------------------------------
await throws("password sbagliata → non sblocca", () =>
  unlockWithPassword(stored, "password-sbagliata1")
);

// --- Riga vecchia, creata prima della condivisione cifrata --------------------
// Deve completarsi da sola al primo accesso, senza una migrazione dedicata.
const legacy: StoredKeys = {
  wrapped_dek: stored.wrapped_dek,
  public_key: null,
  wrapped_private_key: null,
};
const { session: s3, upgrade: up3 } = await unlockWithPassword(legacy, PWD);
eq("riga vecchia → produce un aggiornamento", up3 !== null, true);
eq("l'aggiornamento porta la chiave pubblica", (up3?.public_key ?? "").length > 100, true);
eq("l'aggiornamento porta la privata incartata", (up3?.wrapped_private_key ?? "").length > 100, true);
eq("e intanto i dati si leggono", await decryptText(nota, s3.personal), "Bolletta luce 84,20");

// --- Cambio password: i dati NON si toccano ----------------------------------
const NEW_PWD = "password-nuova-2026";
await unlockWithPassword(stored, PWD);
const rewrapped = await rewrapForNewPassword(NEW_PWD);

const dopoCambio: StoredKeys = {
  wrapped_dek: rewrapped.wrapped_dek,
  public_key: stored.public_key,
  wrapped_private_key: rewrapped.wrapped_private_key ?? null,
};
const { session: s4 } = await unlockWithPassword(dopoCambio, NEW_PWD);
eq("dopo il cambio i dati vecchi si leggono", await decryptText(nota, s4.personal), "Bolletta luce 84,20");
eq("e la condivisione resta possibile", canReceiveShares(), true);
await throws("la vecchia password non apre più", () =>
  unlockWithPassword(dopoCambio, PWD)
);

// --- Cambio password a chiavi bloccate: deve rifiutare ------------------------
// È il vincolo che rende impossibile "recuperare" i dati con un reset via email.
lock();
await throws("bloccato → niente cambio password", () => rewrapForNewPassword("qualunque-cosa1"));

console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
process.exit(failures ? 1 : 0);
