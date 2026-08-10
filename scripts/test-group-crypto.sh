#!/bin/sh
# =============================================================================
# test-group-crypto.sh — la catena che rende leggibile un conto condiviso
# =============================================================================
# Tre livelli incastrati: la chiave di gruppo si apre con la privata RSA del
# membro, apre le chiavi dei conti, che aprono i movimenti. Se si rompe un
# anello la condivisione non dà un errore: mostra NaN al posto degli importi,
# ed e' quello che e' successo davvero il 9 agosto.
#
# Qui si prova la catena sulle primitive vere (niente rete): due utenti, una
# chiave di gruppo, un conto condiviso, e la verifica che il secondo utente
# riapra ESATTAMENTE quello che il primo ha scritto.
#
# Uso: sh scripts/test-group-crypto.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-gc-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/crypto.ts

cat > "$OUT/run.cjs" <<'JS'
const {
  generateDek, generateAccountKey, exportDek, importDek,
  encryptText, decryptText, isEncrypted,
  generateUserKeyPair, exportPublicKey, importPublicKey,
  wrapKeyForRecipient, unwrapKeyFromSender,
} = require("./crypto.js");

let failures = 0;
const eq = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { failures++; console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`); }
  else console.log(`ok   ${label}`);
};
const throws = async (label, fn) => {
  try { await fn(); failures++; console.error(`FAIL ${label}: non ha lanciato`); }
  catch { console.log(`ok   ${label}`); }
};

(async () => {
  // --- Le due parti in causa -------------------------------------------------
  const anna = await generateUserKeyPair();   // proprietaria del conto
  const bruno = await generateUserKeyPair();  // co-membro
  const estraneo = await generateUserKeyPair();

  const annaPersonal = await generateDek();
  const groupKey = await generateDek();

  // --- 1. La chiave di gruppo arriva a Bruno --------------------------------
  const perBruno = await wrapKeyForRecipient(
    groupKey, await importPublicKey(await exportPublicKey(bruno.publicKey)));
  const brunoGroupKey = await unwrapKeyFromSender(perBruno, bruno.privateKey);
  eq("la chiave di gruppo arriva integra",
     await decryptText(await encryptText("prova", groupKey), brunoGroupKey), "prova");

  await throws("un estraneo non apre l'incarto",
    () => unwrapKeyFromSender(perBruno, estraneo.privateKey));

  // --- 2. La chiave del conto viaggia con la chiave di gruppo ---------------
  const contoKey = await generateAccountKey();
  // Anna la tiene incartata con la personale...
  const perAnna = await encryptText(await exportDek(contoKey), annaPersonal);
  // ...e la deposita per il gruppo, incartata con la chiave di gruppo.
  const perGruppo = await encryptText(
    await exportDek(await importDek(await decryptText(perAnna, annaPersonal))), groupKey);
  eq("l'involucro depositato e' cifrato", isEncrypted(perGruppo), true);

  const contoKeyDiBruno = await importDek(await decryptText(perGruppo, brunoGroupKey));

  // --- 3. Bruno legge un movimento di Anna ----------------------------------
  // L'importo e' il caso che conta: un centesimo perso qui e' denaro sbagliato
  // nei totali di casa.
  const importo = "1234.56";
  const cifrato = await encryptText(importo, contoKey);
  eq("Bruno riapre l'importo, identico",
     await decryptText(cifrato, contoKeyDiBruno), importo);
  eq("  e non e' passato da Number()", typeof await decryptText(cifrato, contoKeyDiBruno), "string");

  const vendor = await encryptText("Conad", contoKey);
  eq("il fornitore viaggia con la chiave del conto",
     await decryptText(vendor, contoKeyDiBruno), "Conad");

  // --- 4. Il dizionario: senza, Bruno non sa DI COSA si tratta --------------
  // Il nome della categoria e' cifrato con la personale di Anna, che Bruno non
  // avra' mai. Passa dal dizionario, cifrato con la chiave di gruppo.
  const nomeCategoria = await encryptText("Spesa", annaPersonal);
  await throws("il nome categoria NON si apre con la chiave del gruppo",
    () => decryptText(nomeCategoria, brunoGroupKey));
  const etichetta = await encryptText(await decryptText(nomeCategoria, annaPersonal), groupKey);
  eq("dal dizionario invece si legge",
     await decryptText(etichetta, brunoGroupKey), "Spesa");

  // --- 5. Chi non e' nel gruppo non apre niente -----------------------------
  const altroGruppo = await generateDek();
  await throws("una chiave di gruppo diversa non apre le chiavi dei conti",
    () => decryptText(perGruppo, altroGruppo));
  await throws("ne' le etichette",
    () => decryptText(etichetta, altroGruppo));

  // --- 6. La chiave personale di Anna non si tocca --------------------------
  // Condividere non deve mai esporre la personale: da li' si aprirebbe TUTTO,
  // anche cio' che non e' condiviso.
  await throws("la chiave di gruppo non apre gli involucri personali",
    () => decryptText(perAnna, brunoGroupKey));

  // --- 7. Bruno SCRIVE nel conto di Anna ------------------------------------
  // Il permesso lo controlla il server, il contenuto lo cifra il client: la
  // funzione SQL sa CHI puo' scrivere, non deve poter leggere COSA. Per un
  // pezzo l'importo partiva da qui come numero e finiva in chiaro nel
  // database — l'unica riga leggibile in mezzo a righe cifrate.
  // Bruno cifra con la chiave del CONTO DI ANNA, che ha ricevuto al punto 2.
  const importoScritto = await encryptText(String(1234.56), contoKeyDiBruno);
  eq("cio' che parte per il server e' un involucro", isEncrypted(importoScritto), true);
  eq("e Anna, proprietaria del conto, lo rilegge",
     await decryptText(importoScritto, contoKey), "1234.56");
  // Gli importi non passano da Number: un arrotondamento qui sarebbe denaro
  // perso in silenzio.
  const spiccioli = await encryptText(String(0.1 + 0.2), contoKeyDiBruno);
  eq("l'importo attraversa intatto, arrotondamenti compresi",
     await decryptText(spiccioli, contoKey), String(0.1 + 0.2));
  await throws("e chi non ha la chiave del conto non lo apre",
    () => decryptText(importoScritto, altroGruppo));

  console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
  process.exit(failures ? 1 : 0);
})();
JS

cd "$OUT" && node run.cjs
