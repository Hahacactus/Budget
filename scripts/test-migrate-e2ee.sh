#!/bin/sh
# =============================================================================
# test-migrate-e2ee.sh — la migrazione, su un dataset della dimensione vera.
# =============================================================================
# 4482 movimenti: lo stesso numero che c'è in produzione oggi. Non è civetteria,
# è che i difetti di questa operazione si vedono solo sui numeri veri — un
# fuori-di-uno nei lotti salta righe che restano in chiaro per sempre, e un
# arrotondamento su un importo si nota solo quando gli importi sono tanti e
# diversi fra loro.
#
# Uso: sh scripts/test-migrate-e2ee.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-mg-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/storage/migrate-e2ee.ts

cat > "$OUT/run.cjs" <<'JS'
const { chunk, needsMigration, encryptBatchVerified, MIGRATION_BATCH } =
  require("./storage/migrate-e2ee.js");
const { decryptRow } = require("./storage/crypto-rows.js");
const { generateDek, isEncrypted } = require("./crypto.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};
const throws = async (label, fn) => {
  try { await fn(); failures++; console.error(`FAIL ${label}: doveva lanciare`); }
  catch { console.log(`ok   ${label}`); }
};

// --- Lotti: un fuori-di-uno qui = righe che restano in chiaro per sempre -----
const N = 4482;
const seq = Array.from({ length: N }, (_, i) => i);
const lotti = chunk(seq);
eq("nessuna riga persa", lotti.flat().length, N);
eq("nessuna riga duplicata", new Set(lotti.flat()).size, N);
eq("ordine conservato", lotti.flat().every((v, i) => v === i), true);
eq("numero di lotti", lotti.length, Math.ceil(N / MIGRATION_BATCH));
eq("l'ultimo lotto ha il resto", lotti[lotti.length - 1].length, N % MIGRATION_BATCH);
eq("lista vuota → nessun lotto", chunk([]).length, 0);
eq("meno di un lotto → un lotto", chunk([1, 2, 3]).length, 1);

(async () => {
  const key = await generateDek();

  // --- Il dataset vero: 4482 movimenti con importi che scoprono gli errori ---
  const movimenti = Array.from({ length: N }, (_, i) => ({
    id: `tx-${i}`,
    account_id: "acc-1",
    date: "2026-03-03",
    kind: i % 3 === 0 ? "income" : "expense",
    vendor: i % 7 === 0 ? null : `Fornitore ${i}`,
    // Importi scelti per far emergere gli arrotondamenti: centesimi, cifre
    // grandi, e il classico 0.1+0.2.
    amount: [12.99, 0.01, 1234567.89, 0.30000000000000004, 850, 47.3][i % 6],
    notes: i % 5 === 0 ? "" : `nota ${i}`,
    checked: i % 2 === 0,
  }));

  eq("tutte da migrare all'inizio",
     needsMigration("transactions", movimenti, ["vendor", "notes", "amount"]).length, N);

  const t0 = Date.now();
  const cifrati = [];
  for (const lotto of chunk(movimenti)) {
    cifrati.push(...(await encryptBatchVerified("transactions", lotto, key)));
  }
  const ms = Date.now() - t0;
  eq("tutti i movimenti migrati", cifrati.length, N);
  console.log(`     (${N} righe in ${ms} ms — ${(ms / N).toFixed(2)} ms/riga)`);

  // --- Il denaro torna, riga per riga ----------------------------------------
  let importiOk = 0, testiOk = 0, strutturaOk = 0;
  for (let i = 0; i < N; i++) {
    const back = await decryptRow("transactions", cifrati[i], key);
    if (String(back.amount) === String(movimenti[i].amount)) importiOk++;
    if (back.vendor === movimenti[i].vendor && back.notes === movimenti[i].notes) testiOk++;
    if (back.id === movimenti[i].id && back.date === movimenti[i].date &&
        back.kind === movimenti[i].kind && back.checked === movimenti[i].checked) strutturaOk++;
  }
  eq("TUTTI gli importi tornano esatti", importiOk, N);
  eq("tutti i testi tornano", testiOk, N);
  eq("i campi strutturali sono intatti", strutturaOk, N);
  eq("nessun importo e' rimasto in chiaro",
     cifrati.every((r) => isEncrypted(r.amount)), true);
  eq("i null sono rimasti null",
     cifrati.filter((r) => r.vendor === null).length, movimenti.filter((r) => r.vendor === null).length);

  // --- Idempotenza: rieseguire non fa danni ---------------------------------
  eq("dopo la migrazione non resta niente da fare",
     needsMigration("transactions", cifrati, ["vendor", "notes"]).length, 0);
  const seconda = await encryptBatchVerified("transactions", cifrati.slice(0, 50), key);
  eq("ri-migrare non ri-cifra", seconda[0].amount, cifrati[0].amount);
  const backDue = await decryptRow("transactions", seconda[0], key);
  eq("e i dati restano leggibili", String(backDue.amount), String(movimenti[0].amount));

  // --- Interruzione a metà: lo stato misto è LEGITTIMO ----------------------
  // È la situazione dopo un'app chiusa a metà lavoro: metà righe cifrate,
  // metà in chiaro. L'app deve continuare a funzionare.
  const misto = [...cifrati.slice(0, 100), ...movimenti.slice(100, 200)];
  let leggibili = 0;
  for (let i = 0; i < misto.length; i++) {
    const back = await decryptRow("transactions", misto[i], key, true);
    if (String(back.amount) === String(movimenti[i].amount)) leggibili++;
  }
  eq("stato misto: tutto leggibile lo stesso", leggibili, 200);
  // Una riga in chiaro NON ha bisogno di migrazione solo se ha sia fornitore
  // nullo (i%7) sia nota vuota (i%5), cioe' i multipli di 35. Calcolato e non
  // scritto a mano: un numero magico qui nasconderebbe proprio l'errore che
  // questo test deve trovare.
  const attesi = movimenti.slice(100, 200)
    .filter((r) => r.vendor !== null || r.notes !== "").length;
  eq(`la ripresa vede solo cio' che manca (${attesi})`,
     needsMigration("transactions", misto, ["vendor", "notes"]).length, attesi);

  // --- La verifica deve FERMARE una cifratura che non si riapre --------------
  // Simula il caso peggiore: chiave sbagliata. Deve accorgersene sul primo
  // lotto, quando i dati originali sono ancora in chiaro nel database.
  const altra = await generateDek();
  await throws("riga cifrata con un'altra chiave → si ferma subito",
    () => encryptBatchVerified("transactions", [cifrati[0]], altra));

  console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
  process.exit(failures ? 1 : 0);
})();
JS

cd "$OUT" && node run.cjs
