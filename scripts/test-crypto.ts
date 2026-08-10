// scripts/test-crypto.ts — fixture del nucleo E2EE.
// Eseguibile con Node 25 (type-stripping nativo + WebCrypto globale).
//
// Qui non si verifica "funziona", si verificano le PROPRIETA' che, se saltano,
// non se ne accorge nessuno finche' non e' troppo tardi: che due cifrature
// dello stesso testo siano diverse, che una manomissione venga rilevata, che
// una password sbagliata non apra niente, che il testo in chiaro passi durante
// la migrazione.
//
// ⚠️ Lento di proposito (~10s): ogni operazione sulle chiavi paga 600.000
// iterazioni di PBKDF2. Se diventasse veloce, sarebbe un difetto.

import {
  isEncrypted,
  encryptText,
  decryptText,
  decryptTextAllowingPlain,
  generateDek,
  wrapDek,
  unwrapDek,
  rewrapDek,
  exportDek,
  importDek,
  generateUserKeyPair,
  exportPublicKey,
  importPublicKey,
  wrapPrivateKey,
  unwrapPrivateKey,
  wrapKeyForRecipient,
  unwrapKeyFromSender,
  generateAccountKey,
} from "../src/lib/crypto.ts";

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

const dek = await generateDek();

// --- Contenuti: andata e ritorno ---------------------------------------------
for (const [label, text] of [
  ["semplice", "Spesa settimanale"],
  ["vuoto", ""],
  ["unicode", "Caffè €3,50 —爆買い 🧾"],
  ["apostrofi", "L'affitto dell'appartamento"],
  ["lungo (limite notes)", "x".repeat(2000)],
  ["a capo", "riga uno\nriga due\ttab"],
] as const) {
  const box = await encryptText(text, dek);
  eq(`round-trip ${label}`, await decryptText(box, dek), text);
}

// --- Il cifrato non deve somigliare al chiaro --------------------------------
const secret = "Farmacia Comunale";
const box1 = await encryptText(secret, dek);
eq("il cifrato non contiene il chiaro", box1.includes(secret), false);
eq("isEncrypted riconosce l'involucro", isEncrypted(box1), true);

// --- IV nuovo a ogni cifratura -----------------------------------------------
// Se questa salta, il server puo' dedurre che due movimenti hanno la stessa
// nota confrontando i cifrati — e con GCM il riuso dell'IV rompe la chiave.
const box2 = await encryptText(secret, dek);
eq("stesso testo → cifrati diversi", box1 === box2, false);
eq("ma entrambi decifrano uguale", await decryptText(box2, dek), secret);

// --- Manomissione rilevata ---------------------------------------------------
// AES-GCM e' autenticato: un byte cambiato deve far fallire, non restituire
// spazzatura che l'app poi mostrerebbe come se fosse un dato vero.
const tampered = box1.slice(0, -4) + (box1.endsWith("A") ? "B" : "A") + "===";
await throws("byte cambiato → decifratura fallisce", () => decryptText(tampered, dek));

const otherDek = await generateDek();
await throws("chiave sbagliata → decifratura fallisce", () => decryptText(box1, otherDek));

await throws("involucro troncato → errore", () => decryptText("fvenc1:soloIV", dek));

// --- Il chiaro in lettura e' un ERRORE ---------------------------------------
// Un server ostile potrebbe sostituire un cifrato con un valore in chiaro a sua
// scelta: e' l'unico modo rimasto per iniettare un dato, e va chiuso.
await throws("testo in chiaro rifiutato in lettura",
  () => decryptText("Spesa vecchia", dek));
// Il passaggio sopravvive solo dove una riga non ancora migrata e' attesa.
eq("testo in chiaro passa dove e' lecito",
   await decryptTextAllowingPlain("Spesa vecchia", dek), "Spesa vecchia");
eq("isEncrypted su chiaro", isEncrypted("Spesa vecchia"), false);
eq("isEncrypted su null", isEncrypted(null), false);
// Nessuno puo' digitare U+0001: un utente che scrive "fvenc1:" resta al sicuro.
eq("finto prefisso digitabile", isEncrypted("fvenc1:abc"), false);
eq("finto prefisso passa intatto",
   await decryptTextAllowingPlain("fvenc1:abc", dek), "fvenc1:abc");

// --- Chiavi: incarto e apertura ----------------------------------------------
const PWD = "password-corretta-1";
const wrapped = await wrapDek(dek, PWD);
eq("la chiave incartata non e' il chiaro", wrapped.includes(await exportDek(dek)), false);

const reopened = await unwrapDek(wrapped, PWD);
eq("DEK riaperta = DEK originale", await exportDek(reopened), await exportDek(dek));
eq("e decifra i dati esistenti", await decryptText(box1, reopened), secret);

await throws("password sbagliata → non apre", () => unwrapDek(wrapped, "password-errata"));
await throws("chiave malformata → errore", () => unwrapDek("non-una-chiave", PWD));

// --- Salt diverso a ogni incarto ---------------------------------------------
// Due utenti con la stessa password non devono avere lo stesso incarto.
const wrapped2 = await wrapDek(dek, PWD);
eq("stessa password → incarti diversi", wrapped === wrapped2, false);

// --- Cambio password: i contenuti NON si toccano -----------------------------
const NEW_PWD = "password-nuova-2";
const rewrapped = await rewrapDek(wrapped, PWD, NEW_PWD);
const afterChange = await unwrapDek(rewrapped, NEW_PWD);
eq("dopo il cambio, stessa DEK", await exportDek(afterChange), await exportDek(dek));
eq("i dati vecchi si leggono ancora", await decryptText(box1, afterChange), secret);
await throws("la vecchia password non apre piu'", () => unwrapDek(rewrapped, PWD));

// --- Export/import per il Keychain -------------------------------------------
const raw = await exportDek(dek);
const restored = await importDek(raw);
eq("DEK dal Keychain decifra", await decryptText(box1, restored), secret);
eq("export stabile", await exportDek(restored), raw);

// --- Condivisione: consegnare una chiave senza farla vedere al server --------
// Alice possiede un conto, lo condivide con Bruno. Il server trasporta e non
// capisce; Carla, che non e' nel gruppo, non deve poter aprire niente.
const alice = await generateUserKeyPair();
const bruno = await generateUserKeyPair();
const carla = await generateUserKeyPair();

const contoKey = await generateAccountKey();
const movimento = await encryptText("Affitto 850,00", contoKey);

// La chiave pubblica di Bruno viaggia in chiaro: e' pubblica per definizione.
const brunoPubB64 = await exportPublicKey(bruno.publicKey);
const brunoPub = await importPublicKey(brunoPubB64);

const perBruno = await wrapKeyForRecipient(contoKey, brunoPub);
eq("l'incarto non contiene la chiave", perBruno.includes(await exportDek(contoKey)), false);

const brunoKey = await unwrapKeyFromSender(perBruno, bruno.privateKey);
eq("Bruno legge il movimento condiviso", await decryptText(movimento, brunoKey), "Affitto 850,00");

await throws("Carla non apre l'incarto di Bruno", () =>
  unwrapKeyFromSender(perBruno, carla.privateKey));
await throws("incarto malformato → errore", () =>
  unwrapKeyFromSender("non-un-incarto", bruno.privateKey));

// Alice resta capace di leggere il proprio conto.
eq("Alice legge il proprio conto", await decryptText(movimento, contoKey), "Affitto 850,00");

// --- La chiave privata si recupera su un dispositivo nuovo -------------------
const PRIV_PWD = "password-di-bruno-12";
const wrappedPriv = await wrapPrivateKey(bruno.privateKey, PRIV_PWD);
const brunoAltrove = await unwrapPrivateKey(wrappedPriv, PRIV_PWD);
const contoKeyAltrove = await unwrapKeyFromSender(perBruno, brunoAltrove);
eq(
  "chiave privata recuperata → legge il conto condiviso",
  await decryptText(movimento, contoKeyAltrove),
  "Affitto 850,00"
);
await throws("password sbagliata → niente chiave privata", () =>
  unwrapPrivateKey(wrappedPriv, "password-sbagliata-1"));

// Le chiavi pubbliche di due utenti diversi non coincidono.
eq(
  "chiavi pubbliche distinte",
  (await exportPublicKey(alice.publicKey)) === (await exportPublicKey(bruno.publicKey)),
  false
);

console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
process.exit(failures ? 1 : 0);
