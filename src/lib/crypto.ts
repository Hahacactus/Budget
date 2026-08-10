// =============================================================================
// crypto.ts — nucleo della cifratura end-to-end. Nessuno stato, nessuna rete.
// =============================================================================
// Obiettivo: il server (e quindi il Titolare) conserva testo che NON puo'
// leggere. La chiave non lascia mai il dispositivo in chiaro.
//
// SCHEMA A DUE LIVELLI — e' quello di Bitwarden/Proton, e serve perche' senza
// non si potrebbe cambiare password:
//
//   DEK  (Data Encryption Key)  chiave casuale a 256 bit. Cifra i CONTENUTI.
//                               Non cambia mai per tutta la vita dell'account.
//   KEK  (Key Encryption Key)   derivata dalla password. Cifra la sola DEK.
//
// Sul server finisce solo la DEK incartata dalla KEK. Cambio password =>
// si re-incarta la DEK con la nuova KEK: i 4482 movimenti non si toccano.
// Se la DEK derivasse direttamente dalla password, cambiarla significherebbe
// ricifrare l'intero database.
//
// LE QUATTRO CHIAVI, perche' la condivisione resta viva:
//
//   coppia RSA per utente   riceve le chiavi altrui. Pubblica in chiaro sul
//                           server, privata incartata dalla password.
//   chiave personale (DEK)  cio' che non si condivide: categorie, budget,
//                           memoria delle scansioni.
//   chiave per conto        i contenuti dei movimenti di quel conto. E'
//                           l'unita' che si condivide, quindi e' l'unita' che
//                           ha una chiave propria.
//   chiave di gruppo        il "dizionario" delle etichette condivise
//                           (`group_labels`): senza, un membro vedrebbe importi
//                           e date senza sapere di cosa si tratta, perche' il
//                           nome della categoria e' cifrato con la chiave
//                           personale del proprietario.
//
// COSA IL SERVER VEDE COMUNQUE, e non e' un difetto ma una scelta:
//   - `user_id`, `id`, le foreign key: servono a RLS e integrita' referenziale
//   - `date`: serve alla paginazione (`order by date desc`, cap 1000 righe)
//   - `updated_at`: serve alla guardia LWW `fv_lww_guard`
// Il server sa CHE esiste un movimento e QUANDO. Non sa di quanto, di chi,
// ne' perche'.
//
// SCELTE CRITTOGRAFICHE
//   AES-256-GCM   cifratura autenticata: se un byte cambia, la decifratura
//                 fallisce invece di restituire spazzatura.
//   IV a 96 bit   casuale a OGNI cifratura. Riutilizzare un IV con GCM e'
//                 catastrofico (si recupera la chiave di autenticazione), per
//                 questo non esiste nessuna via per passarlo dall'esterno.
//   PBKDF2-SHA256 600.000 iterazioni (raccomandazione OWASP). Argon2id sarebbe
//                 migliore contro le GPU, ma non esiste in WebCrypto e
//                 costerebbe una dipendenza WASM: il prefisso di versione negli
//                 involucri permette di cambiarlo dopo senza rompere i dati.
//
// TUTTO passa da WebCrypto (`globalThis.crypto.subtle`), nativo nel browser,
// nel WebView di Capacitor e in Node: zero dipendenze.
// =============================================================================

/** Prefisso degli involucri: cominciano con U+0001, un carattere di controllo
 *  che un utente NON puo' digitare. Cosi' "questo valore e' cifrato?" e' una
 *  domanda senza ambiguita' anche se qualcuno scrive `fvenc1:` dentro una nota.
 *  Postgres lo accetta in una colonna text (rifiuta solo il byte NUL).
 *
 *  Scritto come escape e non come carattere letterale di proposito: un
 *  carattere invisibile nel sorgente e' esattamente cio' che un editor o un
 *  copia-incolla mangiano senza che nessuno se ne accorga. */
const ENV_PREFIX = "\u0001fvenc1:";
const KEY_PREFIX = "\u0001fvkey1:";

const IV_BYTES = 12; // 96 bit: la dimensione raccomandata per AES-GCM
const SALT_BYTES = 16;
const PBKDF2_ITERATIONS = 600_000;

// -----------------------------------------------------------------------------
// base64 — le colonne sono `text`, i dati cifrati sono byte.
// -----------------------------------------------------------------------------

function toB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

// `Uint8Array<ArrayBuffer>` e non il semplice `Uint8Array`: da TypeScript 5.7
// l'array e' generico sul buffer, e `Uint8Array<ArrayBufferLike>` (che
// includerebbe SharedArrayBuffer) non e' un `BufferSource` valido per WebCrypto.
// Annotare il tipo largo qui faceva fallire ogni chiamata a encrypt/decrypt.
function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

/** `TextEncoder.encode` restituisce il tipo largo: qui si ricopia in un buffer
 *  garantito, che e' l'unico accettato da WebCrypto. */
function utf8(s: string): Uint8Array<ArrayBuffer> {
  const src = enc.encode(s);
  const out = new Uint8Array(src.length);
  out.set(src);
  return out;
}

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c?.subtle) {
    // Succede solo su HTTP non locale: WebCrypto e' ristretto ai contesti
    // sicuri. Meglio fermarsi che scrivere dati in chiaro credendoli cifrati.
    throw new Error("WebCrypto non disponibile: serve un contesto sicuro (HTTPS)");
  }
  return c.subtle;
}

function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

// -----------------------------------------------------------------------------
// Contenuti
// -----------------------------------------------------------------------------

/** `true` se il valore e' gia' un involucro cifrato di questo modulo. */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(ENV_PREFIX);
}

/** Cifra una stringa con la DEK. Ogni chiamata usa un IV nuovo, quindi lo
 *  stesso testo produce involucri diversi: il server non puo' dedurre che due
 *  movimenti hanno la stessa nota confrontando i cifrati. */
export async function encryptText(plain: string, dek: CryptoKey): Promise<string> {
  const iv = randomBytes(IV_BYTES);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, dek, utf8(plain));
  return `${ENV_PREFIX}${toB64(iv)}:${toB64(new Uint8Array(ct))}`;
}

/** Decifra un involucro. **Un valore non cifrato e' un errore.**
 *
 *  ⚠️ La severita' e' la difesa: senza, un server ostile potrebbe sostituire
 *  un cifrato con un valore in chiaro a sua scelta — un importo, un nome — e
 *  l'app lo mostrerebbe come autentico. Con AES-GCM un cifrato manomesso non
 *  si apre; il chiaro invece si "apre" sempre, ed era l'unico modo rimasto per
 *  iniettare un valore dall'esterno.
 *
 *  Chi legge dati altrui, o dati che il server puo' aver toccato, usa QUESTA.
 *  Il passaggio del chiaro sopravvive solo in `decryptTextAllowingPlain`, per
 *  i tre percorsi che incontrano legittimamente righe non ancora migrate. */
export async function decryptText(value: string, dek: CryptoKey): Promise<string> {
  if (!isEncrypted(value)) {
    throw new Error("Valore atteso cifrato, trovato in chiaro");
  }
  return decryptEnvelope(value, dek);
}

/** Come `decryptText`, ma un valore gia' in chiaro passa intatto.
 *
 *  ⚠️ SOLO per i percorsi che incontrano righe non ancora migrate, e sono tre:
 *  la verifica della migrazione (che rilegge la riga in chiaro per confrontarla
 *  con quella cifrata), lo spostamento di righe fra conti, e la pubblicazione
 *  delle etichette di gruppo. In tutti e tre il dato e' NOSTRO e sta per essere
 *  cifrato: non c'e' niente che un server possa guadagnare a declassarlo.
 *
 *  Non usarla in lettura. Se ti serve li', il problema e' un altro. */
export async function decryptTextAllowingPlain(
  value: string,
  dek: CryptoKey
): Promise<string> {
  if (!isEncrypted(value)) return value;
  return decryptEnvelope(value, dek);
}

async function decryptEnvelope(value: string, dek: CryptoKey): Promise<string> {
  const [ivB64, ctB64] = value.slice(ENV_PREFIX.length).split(":");
  if (!ivB64 || !ctB64) throw new Error("Involucro cifrato malformato");
  const pt = await subtle().decrypt(
    { name: "AES-GCM", iv: fromB64(ivB64) },
    dek,
    fromB64(ctB64)
  );
  return dec.decode(pt);
}

// -----------------------------------------------------------------------------
// Chiavi
// -----------------------------------------------------------------------------

/** Nuova DEK casuale. Si genera UNA volta, alla creazione dell'account. */
export async function generateDek(): Promise<CryptoKey> {
  return subtle().generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

/** Deriva la KEK dalla password. Lenta apposta: e' cio' che rende costoso
 *  provare le password a tappeto su un database rubato. Si paga una volta per
 *  accesso, non a ogni movimento.
 *
 *  MISURATO (M-series, SHA-256 in hardware): 600.000 iterazioni = **69 ms**.
 *  Il costo scala lineare (1k→1,4ms · 100k→12ms · 1,2M→134ms), quindi le
 *  iterazioni vengono applicate davvero. Su un telefono di fascia media
 *  aspettarsi 3-5x, cioe' ~250-350 ms: invisibile all'utente.
 *
 *  ⚠️ LIMITE NOTO, non un difetto di implementazione: PBKDF2 e' parallelizzabile
 *  su GPU, dove SHA-256 va a milioni di hash/secondo. Contro un attaccante
 *  attrezzato protegge molto meno di quanto suggeriscano i 69 ms. La difesa
 *  giusta e' **Argon2id** (memory-hard, la GPU non aiuta), che pero' non esiste
 *  in WebCrypto e costerebbe una dipendenza WASM. Restiamo su PBKDF2-600k —
 *  che e' la raccomandazione OWASP corrente, non una scorciatoia — e il
 *  prefisso di versione degli involucri permettera' di passare ad Argon2id
 *  re-incartando la sola DEK, senza toccare un byte dei contenuti.
 *
 *  Da tenere in prospettiva: questo percorso protegge il recupero DA PASSWORD
 *  dopo un furto del database. La chiave di tutti i giorni vive nel Keychain
 *  del dispositivo e non passa da qui. */
async function deriveKek(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await subtle().importKey(
    "raw",
    utf8(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle().deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/** Incarta la DEK con la password. Il risultato e' l'UNICA cosa che finisce
 *  sul server: senza la password non e' apribile, e la password il server non
 *  la vede mai (l'autenticazione usa un hash, che e' un'altra cosa). */
export async function wrapDek(dek: CryptoKey, password: string): Promise<string> {
  return wrapRawWithPassword(await subtle().exportKey("raw", dek), password);
}

/** Motore condiviso da `wrapDek` e `wrapPrivateKey`: incarta byte qualunque con
 *  una chiave derivata dalla password. Averlo in un posto solo evita che i due
 *  percorsi divergano su salt, IV o numero di iterazioni. */
async function wrapRawWithPassword(raw: ArrayBuffer, password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const kek = await deriveKek(password, salt);
  const iv = randomBytes(IV_BYTES);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, kek, raw);
  return `${KEY_PREFIX}${toB64(salt)}:${toB64(iv)}:${toB64(new Uint8Array(ct))}`;
}

async function unwrapRawWithPassword(
  wrapped: string,
  password: string
): Promise<ArrayBuffer> {
  if (!wrapped.startsWith(KEY_PREFIX)) throw new Error("Chiave incartata malformata");
  const [saltB64, ivB64, ctB64] = wrapped.slice(KEY_PREFIX.length).split(":");
  if (!saltB64 || !ivB64 || !ctB64) throw new Error("Chiave incartata malformata");
  const kek = await deriveKek(password, fromB64(saltB64));
  try {
    return await subtle().decrypt(
      { name: "AES-GCM", iv: fromB64(ivB64) },
      kek,
      fromB64(ctB64)
    );
  } catch {
    throw new Error("Password errata");
  }
}

/** Apre la DEK. Password sbagliata => il tag GCM non torna e la decifratura
 *  fallisce: e' anche il modo in cui si verifica una password senza che il
 *  server sappia nulla. */
export async function unwrapDek(wrapped: string, password: string): Promise<CryptoKey> {
  const raw = await unwrapRawWithPassword(wrapped, password);
  return subtle().importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

/** Nuova chiave per un'unita' condivisibile (un conto, un portafoglio). Stesso
 *  tipo della DEK: la differenza non e' nella chiave ma in chi la possiede. */
export async function generateAccountKey(): Promise<CryptoKey> {
  return generateDek();
}

// -----------------------------------------------------------------------------
// Codice di recupero
// -----------------------------------------------------------------------------
// Una SECONDA copia degli involucri, chiusa con un codice casuale invece che
// con la password. Serve al solo caso che nient'altro copre: password
// dimenticata E nessun dispositivo dove l'app sia ancora sbloccata.
//
// Alfabeto senza caratteri ambigui: niente I/L/O/0/1, perche' questo codice
// viene ricopiato a mano su un foglio e riletto mesi dopo, magari male.
// 24 caratteri da 32 simboli = 120 bit di entropia: indovinarlo e' fuori
// discussione, quindi non serve nemmeno la protezione di PBKDF2 — che pero'
// si applica comunque, gratis, perche' riusa la stessa strada della password.

// Niente I, L, O, 0, 1: sono le coppie che si confondono ricopiando a mano.
// Restano 31 simboli — NON una potenza di due, e questo cambia come si sorteggia.
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const RECOVERY_GROUPS = 6;
const RECOVERY_GROUP_LEN = 4;

/** Genera un codice tipo `K7QM-3XPA-...`. Va mostrato UNA volta e mai
 *  conservato: dopo, di lui resta solo cio' che ha chiuso.
 *
 *  ⚠️ RIFIUTO CAMPIONARIO, non modulo. Con 31 simboli, `byte % 31` non e'
 *  uniforme: 256 = 8x31 + 8, quindi i primi 8 caratteri uscirebbero 9 volte su
 *  256 contro 8 delle altre. La perdita di entropia sarebbe minima, ma un
 *  generatore di segreti storto e' il tipo di difetto che nessuno nota e che
 *  poi si cita nei postmortem. Si scartano i byte oltre l'ultimo multiplo
 *  intero (>= 248) e si ripesca. */
export function generateRecoveryCode(): string {
  const n = RECOVERY_GROUPS * RECOVERY_GROUP_LEN;
  const limit = 256 - (256 % RECOVERY_ALPHABET.length); // 248
  const chars: string[] = [];
  while (chars.length < n) {
    for (const b of randomBytes(n)) {
      if (b >= limit) continue;
      chars.push(RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]);
      if (chars.length === n) break;
    }
  }
  const groups: string[] = [];
  for (let i = 0; i < n; i += RECOVERY_GROUP_LEN) {
    groups.push(chars.slice(i, i + RECOVERY_GROUP_LEN).join(""));
  }
  return groups.join("-");
}

/** Normalizza cio' che l'utente digita: minuscole, spazi e trattini mancanti
 *  non devono far fallire un recupero che sarebbe altrimenti corretto. */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function wrapDekWithRecoveryCode(
  dek: CryptoKey,
  code: string
): Promise<string> {
  return wrapRawWithPassword(await subtle().exportKey("raw", dek), normalizeRecoveryCode(code));
}

export async function unwrapDekWithRecoveryCode(
  wrapped: string,
  code: string
): Promise<CryptoKey> {
  const raw = await unwrapRawWithPassword(wrapped, normalizeRecoveryCode(code));
  return subtle().importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

export async function wrapPrivateKeyWithRecoveryCode(
  priv: CryptoKey,
  code: string
): Promise<string> {
  return wrapRawWithPassword(
    await subtle().exportKey("pkcs8", priv),
    normalizeRecoveryCode(code)
  );
}

export async function unwrapPrivateKeyWithRecoveryCode(
  wrapped: string,
  code: string
): Promise<CryptoKey> {
  const raw = await unwrapRawWithPassword(wrapped, normalizeRecoveryCode(code));
  return subtle().importKey("pkcs8", raw, RSA_PARAMS, true, ["decrypt"]);
}

/** Re-incarta la stessa DEK con una password nuova. E' TUTTO quello che serve
 *  al cambio password: i contenuti non si toccano. */
export async function rewrapDek(
  wrapped: string,
  oldPassword: string,
  newPassword: string
): Promise<string> {
  return wrapDek(await unwrapDek(wrapped, oldPassword), newPassword);
}

// -----------------------------------------------------------------------------
// Persistenza della DEK sul dispositivo
// -----------------------------------------------------------------------------
// Una CryptoKey non e' serializzabile: per tenerla nel Keychain iOS / Keystore
// Android (che si sincronizzano da soli fra i dispositivi dell'utente, ed e' il
// motivo per cui NON serve un codice di recupero obbligatorio) va esportata in
// byte. Questi byte sono il segreto piu' importante dell'app: non devono MAI
// finire in localStorage, nei log o in un backup non cifrato.

export async function exportDek(dek: CryptoKey): Promise<string> {
  return toB64(new Uint8Array(await subtle().exportKey("raw", dek)));
}

// -----------------------------------------------------------------------------
// Condivisione fra utenti — coppia di chiavi asimmetriche
// -----------------------------------------------------------------------------
// Con la E2EE la RLS non basta piu': decide CHI puo' scaricare una riga, ma per
// leggerla serve anche la chiave. Quindi ogni unita' condivisibile (un conto, un
// portafoglio) ha una chiave propria, e condividerla significa consegnarla agli
// altri membri senza farla passare in chiaro dal server.
//
// Il meccanismo: ogni utente ha una coppia di chiavi. La pubblica sta sul server
// in chiaro (e' pubblica); la privata e' incartata dalla password, come la DEK.
// Chi condivide prende la chiave del conto, la cifra con la chiave PUBBLICA del
// destinatario, e deposita il risultato. Solo il destinatario puo' aprirlo.
//
// RSA-OAEP a 3072 bit. Misurato: keygen 40 ms, incarto+apertura 2,2 ms, chiave
// pubblica 422 byte. A 4096 il keygen sale a 838 ms — venti volte tanto per un
// margine che a 3072 arriva comunque ben oltre il 2030.
//
// ⚠️ LIMITE STRUTTURALE, da scrivere nei Termini: la revoca non e' retroattiva.
// Chi ha gia' scaricato e decifrato conserva quei dati, e togliergli il permesso
// non glieli cancella dal dispositivo. Vale per Signal come per noi.

const RSA_PARAMS = {
  name: "RSA-OAEP",
  modulusLength: 3072,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: "SHA-256",
} as const;

const SHARE_PREFIX = "fvshr1:";

export async function generateUserKeyPair(): Promise<CryptoKeyPair> {
  return subtle().generateKey(RSA_PARAMS, true, ["encrypt", "decrypt"]);
}

/** La chiave pubblica viaggia in chiaro: e' pubblica per definizione. */
export async function exportPublicKey(pub: CryptoKey): Promise<string> {
  return toB64(new Uint8Array(await subtle().exportKey("spki", pub)));
}

export async function importPublicKey(b64: string): Promise<CryptoKey> {
  return subtle().importKey("spki", fromB64(b64), RSA_PARAMS, true, ["encrypt"]);
}

/** Incarta la chiave privata con la password, come si fa con la DEK: serve a
 *  poterla riavere su un dispositivo nuovo. Stesso formato `fvkey1:`. */
export async function wrapPrivateKey(priv: CryptoKey, password: string): Promise<string> {
  return wrapRawWithPassword(await subtle().exportKey("pkcs8", priv), password);
}

export async function unwrapPrivateKey(
  wrapped: string,
  password: string
): Promise<CryptoKey> {
  const raw = await unwrapRawWithPassword(wrapped, password);
  return subtle().importKey("pkcs8", raw, RSA_PARAMS, true, ["decrypt"]);
}

/** La chiave privata in forma grezza, per la cache del dispositivo.
 *
 *  ⚠️ Il risultato NON va scritto da nessuna parte che non sia il Keychain /
 *  Keystore: è la chiave in chiaro, non un involucro. */
export async function exportPrivateKeyRaw(priv: CryptoKey): Promise<string> {
  return toB64(new Uint8Array(await subtle().exportKey("pkcs8", priv)));
}

export async function importPrivateKeyRaw(b64: string): Promise<CryptoKey> {
  return subtle().importKey("pkcs8", fromB64(b64), RSA_PARAMS, true, ["decrypt"]);
}

/** Consegna una chiave (di un conto, di un portafoglio) a un altro utente,
 *  cifrandola con la sua chiave pubblica. Il server trasporta e non capisce. */
export async function wrapKeyForRecipient(
  key: CryptoKey,
  recipientPublicKey: CryptoKey
): Promise<string> {
  const raw = await subtle().exportKey("raw", key);
  const ct = await subtle().encrypt({ name: "RSA-OAEP" }, recipientPublicKey, raw);
  return `${SHARE_PREFIX}${toB64(new Uint8Array(ct))}`;
}

/** Apre una chiave ricevuta da qualcun altro con la propria chiave privata. */
export async function unwrapKeyFromSender(
  wrapped: string,
  myPrivateKey: CryptoKey
): Promise<CryptoKey> {
  if (!wrapped.startsWith(SHARE_PREFIX)) throw new Error("Chiave condivisa malformata");
  const raw = await subtle().decrypt(
    { name: "RSA-OAEP" },
    myPrivateKey,
    fromB64(wrapped.slice(SHARE_PREFIX.length))
  );
  return subtle().importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

export async function importDek(raw: string): Promise<CryptoKey> {
  return subtle().importKey("raw", fromB64(raw), { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}
