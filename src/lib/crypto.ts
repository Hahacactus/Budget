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

/** Decifra un involucro.
 *
 *  ⚠️ Un valore NON cifrato viene restituito tale e quale, di proposito:
 *  durante la migrazione le righe vecchie sono ancora in chiaro e devono
 *  restare leggibili. Quando la migrazione sara' completa questo passaggio
 *  andra' tolto, cosi' un testo in chiaro diventera' un errore rumoroso
 *  invece di passare inosservato. */
export async function decryptText(value: string, dek: CryptoKey): Promise<string> {
  if (!isEncrypted(value)) return value;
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
  const salt = randomBytes(SALT_BYTES);
  const kek = await deriveKek(password, salt);
  const iv = randomBytes(IV_BYTES);
  const raw = await subtle().exportKey("raw", dek);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, kek, raw);
  return `${KEY_PREFIX}${toB64(salt)}:${toB64(iv)}:${toB64(new Uint8Array(ct))}`;
}

/** Apre la DEK. Password sbagliata => il tag GCM non torna e la decifratura
 *  fallisce: e' anche il modo in cui si verifica una password senza che il
 *  server sappia nulla. */
export async function unwrapDek(wrapped: string, password: string): Promise<CryptoKey> {
  if (!wrapped.startsWith(KEY_PREFIX)) throw new Error("Chiave incartata malformata");
  const [saltB64, ivB64, ctB64] = wrapped.slice(KEY_PREFIX.length).split(":");
  if (!saltB64 || !ivB64 || !ctB64) throw new Error("Chiave incartata malformata");
  const kek = await deriveKek(password, fromB64(saltB64));
  let raw: ArrayBuffer;
  try {
    raw = await subtle().decrypt(
      { name: "AES-GCM", iv: fromB64(ivB64) },
      kek,
      fromB64(ctB64)
    );
  } catch {
    throw new Error("Password errata");
  }
  return subtle().importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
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

export async function importDek(raw: string): Promise<CryptoKey> {
  return subtle().importKey("raw", fromB64(raw), { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}
