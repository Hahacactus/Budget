#!/bin/sh
# =============================================================================
# test-move-account.sh — spostare un movimento fra conti senza distruggerlo.
# =============================================================================
# I campi cifrati di un movimento sono chiusi con la chiave del CONTO. Cambiare
# `account_id` e basta lascia la riga chiusa con una chiave che nessuno andra'
# piu' a cercare — e se il conto di partenza viene eliminato, il suo involucro
# sparisce con lui e quei soldi non si rileggono mai piu'.
#
# Qui si riproduce il difetto e si dimostra che la ricifratura lo chiude.
# Uso: sh scripts/test-move-account.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-mv-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/storage/crypto-rows.ts src/lib/storage/key-ring.ts

cat > "$OUT/run.cjs" <<'JS'
const { encryptRow, decryptRow, decryptRowTryKeys } = require("./storage/crypto-rows.js");
const { createAccountKey, openAccountKey, keyForAccount, clearKeyRing } = require("./storage/key-ring.js");
const { generateDek, isEncrypted } = require("./crypto.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};
const throws = async (label, fn) => {
  try { await fn(); failures++; console.error(`FAIL ${label}: non ha lanciato`); }
  catch { console.log(`ok   ${label}`); }
};

(async () => {
  clearKeyRing();
  const personale = await generateDek();
  const A = await createAccountKey(personale);   // conto di partenza
  const B = await createAccountKey(personale);   // conto di destinazione
  await openAccountKey("conto-A", A.wrapped, personale);
  await openAccountKey("conto-B", B.wrapped, personale);

  const originale = { id: "t1", account_id: "conto-A", amount: "1234.56", vendor: "Farmacia", notes: "" };
  const suA = await encryptRow("transactions", originale, keyForAccount("conto-A", personale));
  eq("l'importo esce cifrato", isEncrypted(suA.amount), true);

  // --- il difetto: si cambia solo il padrone -------------------------------
  const spostatoSenzaRicifrare = { ...suA, account_id: "conto-B" };
  await throws(
    "spostato senza ricifrare: la chiave del conto nuovo NON lo apre",
    () => decryptRow("transactions", spostatoSenzaRicifrare, keyForAccount("conto-B", personale))
  );
  await throws(
    "e nemmeno il ripiego sulla personale, che e' cio' che fa load()",
    () => decryptRowTryKeys("transactions", spostatoSenzaRicifrare, [
      keyForAccount("conto-B", personale), personale,
    ])
  );

  // --- il rimedio: si riapre con la chiave di partenza e si richiude --------
  const inChiaro = await decryptRow("transactions", suA, keyForAccount("conto-A", personale));
  const spostatoBene = {
    ...(await encryptRow("transactions", inChiaro, keyForAccount("conto-B", personale))),
    account_id: "conto-B",
  };
  const riletto = await decryptRow("transactions", spostatoBene, keyForAccount("conto-B", personale));
  eq("ricifrato: il conto nuovo lo apre", riletto.amount, "1234.56");
  eq("il fornitore sopravvive", riletto.vendor, "Farmacia");
  eq("l'importo non viene arrotondato dal giro", riletto.amount, originale.amount);
  eq("sul server resta cifrato", isEncrypted(spostatoBene.amount), true);

  // Il conto di partenza puo' sparire: la riga non dipende piu' da lui.
  clearKeyRing();
  await openAccountKey("conto-B", B.wrapped, personale);
  const dopoLaCancellazione = await decryptRow(
    "transactions", spostatoBene, keyForAccount("conto-B", personale)
  );
  eq("eliminato il conto di partenza, si legge ancora", dopoLaCancellazione.amount, "1234.56");

  // La stringa vuota resta vuota: cifrare il nulla creerebbe un involucro dove
  // il database si aspetta assenza di valore.
  eq("le note vuote restano vuote", riletto.notes, "");

  console.log(failures ? `\n${failures} asserzioni fallite` : "\nTutto a posto");
  process.exit(failures ? 1 : 0);
})();
JS

node "$OUT/run.cjs"
