#!/bin/sh
# =============================================================================
# test-key-ring.sh — quale chiave apre quale riga.
# =============================================================================
# Sbagliare qui non produce un errore: produce dati che il proprietario legge e
# i membri no, o viceversa. E si scopre settimane dopo, quando qualcuno apre un
# conto condiviso e lo trova vuoto.
#
# Compilato perché il modulo importa `../crypto` senza estensione.
# Uso: sh scripts/test-key-ring.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-kr-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/storage/key-ring.ts

cat > "$OUT/run.cjs" <<'JS'
const {
  createAccountKey, openAccountKey, rememberAccountKey,
  keyForAccount, clearKeyRing, openKeyCount,
} = require("./storage/key-ring.js");
const {
  generateDek, encryptText, decryptText, exportDek,
  generateUserKeyPair, wrapKeyForRecipient, unwrapKeyFromSender,
} = require("./crypto.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

(async () => {
  clearKeyRing();
  const personale = await generateDek();

  // --- Un conto nuovo nasce con la sua chiave --------------------------------
  const { key: kConto, wrapped } = await createAccountKey(personale);
  eq("l'involucro non contiene la chiave in chiaro",
     wrapped.includes(await exportDek(kConto)), false);

  // Il movimento si cifra con la chiave del CONTO, non con la personale.
  const mov = await encryptText("Affitto 850", kConto);
  let letto = null;
  try { letto = await decryptText(mov, personale); } catch { letto = "ILLEGGIBILE"; }
  eq("la chiave personale NON apre i movimenti del conto", letto, "ILLEGGIBILE");

  // --- Riaprire il conto da zero (nuovo avvio) -------------------------------
  clearKeyRing();
  const riaperta = await openAccountKey("acc1", wrapped, personale);
  eq("la chiave del conto si riapre", await decryptText(mov, riaperta), "Affitto 850");
  eq("ed e' in cache", openKeyCount(), 1);

  // Seconda apertura: dalla cache, senza rifare il lavoro.
  const ancora = await openAccountKey("acc1", wrapped, personale);
  eq("la seconda volta viene dalla cache", ancora === riaperta, true);
  eq("nessuna chiave in piu'", openKeyCount(), 1);

  // --- Conto pre-migrazione: nessun involucro → chiave personale -------------
  clearKeyRing();
  const vecchio = await openAccountKey("acc-vecchio", null, personale);
  eq("conto senza involucro → chiave personale", vecchio === personale, true);
  eq("e non sporca la cache", openKeyCount(), 0);

  // --- keyForAccount: la scelta riga per riga --------------------------------
  clearKeyRing();
  rememberAccountKey("acc1", kConto);
  eq("movimento del conto → chiave del conto",
     keyForAccount("acc1", personale) === kConto, true);
  eq("conto sconosciuto → personale",
     keyForAccount("acc-ignoto", personale) === personale, true);
  eq("senza conto → personale",
     keyForAccount(null, personale) === personale, true);
  eq("undefined → personale",
     keyForAccount(undefined, personale) === personale, true);

  // --- Condivisione: il membro riceve la chiave del conto -------------------
  // E' il giro completo: la chiave esiste gia', si incarta per il destinatario
  // e i movimenti NON si toccano.
  const membro = await generateUserKeyPair();
  const perMembro = await wrapKeyForRecipient(kConto, membro.publicKey);
  const kDalMembro = await unwrapKeyFromSender(perMembro, membro.privateKey);
  eq("il membro legge i movimenti condivisi",
     await decryptText(mov, kDalMembro), "Affitto 850");

  // Il membro registra la chiave ricevuta nel proprio portachiavi.
  clearKeyRing();
  rememberAccountKey("acc1", kDalMembro);
  eq("e la usa per quel conto",
     await decryptText(mov, keyForAccount("acc1", personale)), "Affitto 850");

  // --- Due conti, due chiavi diverse ----------------------------------------
  clearKeyRing();
  const a = await createAccountKey(personale);
  const b = await createAccountKey(personale);
  eq("conti diversi → chiavi diverse",
     (await exportDek(a.key)) === (await exportDek(b.key)), false);
  const movA = await encryptText("solo di A", a.key);
  let cross = null;
  try { cross = await decryptText(movA, b.key); } catch { cross = "ILLEGGIBILE"; }
  eq("la chiave di B non apre i movimenti di A", cross, "ILLEGGIBILE");

  // --- clearKeyRing dimentica davvero ---------------------------------------
  rememberAccountKey("acc1", kConto);
  clearKeyRing();
  eq("dopo clearKeyRing la cache e' vuota", openKeyCount(), 0);
  eq("e si ripiega sulla personale",
     keyForAccount("acc1", personale) === personale, true);

  console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
  process.exit(failures ? 1 : 0);
})();
JS

cd "$OUT" && node run.cjs
