#!/bin/sh
# =============================================================================
# test-crypto-rows.sh — cosa si cifra, e cosa deve restare intatto.
# =============================================================================
# È lo strato che tocca i soldi: se un importo si arrotonda nel giro
# cifra/decifra l'utente perde denaro senza accorgersene, e se un campo
# strutturale (id, date, kind) finisse cifrato per sbaglio si romperebbero RLS,
# paginazione e guardia LWW.
#
# Compilato perché il modulo importa `../crypto` senza estensione.
# Uso: sh scripts/test-crypto-rows.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-cr-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/storage/crypto-rows.ts

cat > "$OUT/run.cjs" <<'JS'
const { encryptRow, decryptRow, encryptRows, decryptRows, looksEncrypted } =
  require("./storage/crypto-rows.js");
const { generateDek, isEncrypted } = require("./crypto.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};
const throws = async (label, fn) => {
  try {
    await fn();
    failures++;
    console.error(`FAIL ${label}: doveva lanciare, non ha lanciato`);
  } catch {
    console.log(`ok   ${label}`);
  }
};

(async () => {
  const key = await generateDek();
  const other = await generateDek();

  const tx = {
    id: "11111111-1111-1111-1111-111111111111",
    user_id: "22222222-2222-2222-2222-222222222222",
    date: "2026-03-03",
    kind: "expense",
    account_id: "33333333-3333-3333-3333-333333333333",
    category_id: null,
    vendor: "Farmacia Comunale",
    amount: 47.3,
    notes: "medicinali",
    checked: false,
    planned: false,
    receipt_image: "@receipt",
    created_at: "2026-03-03T10:00:00Z",
    updated_at: "2026-03-03T10:00:00Z",
  };

  const enc = await encryptRow("transactions", tx, key);

  // --- Cio' che DEVE restare in chiaro ---------------------------------------
  // Se uno di questi finisse cifrato si romperebbero RLS, paginazione o LWW.
  for (const f of ["id", "user_id", "date", "kind", "account_id", "checked",
                   "planned", "created_at", "updated_at"]) {
    eq(`intatto: ${f}`, enc[f], tx[f]);
  }

  // --- Cio' che DEVE essere cifrato ------------------------------------------
  eq("vendor cifrato", isEncrypted(enc.vendor), true);
  eq("notes cifrate", isEncrypted(enc.notes), true);
  eq("amount cifrato", isEncrypted(enc.amount), true);
  eq("il cifrato non contiene il nome",
     JSON.stringify(enc).includes("Farmacia"), false);
  eq("il cifrato non contiene l'importo",
     JSON.stringify(enc).includes("47.3"), false);

  // --- Andata e ritorno -------------------------------------------------------
  const dec = await decryptRow("transactions", enc, key);
  eq("vendor torna", dec.vendor, "Farmacia Comunale");
  eq("notes tornano", dec.notes, "medicinali");
  // L'importo torna come STRINGA: chi legge lo converte, ma il giro non deve
  // arrotondarlo per conto suo.
  eq("amount torna esatto", dec.amount, "47.3");
  eq("category_id null resta null", dec.category_id, null);

  // --- Importi che scoprono gli arrotondamenti -------------------------------
  for (const v of [0, 0.01, 1234567.89, 999999999.99, 0.1 + 0.2]) {
    const r = await encryptRow("transactions", { amount: v }, key);
    const back = await decryptRow("transactions", r, key);
    eq(`importo esatto ${v}`, back.amount, String(v));
  }

  // --- null ed ""  non diventano involucri -----------------------------------
  const vuoti = await encryptRow("transactions",
    { vendor: null, notes: "", amount: 0 }, key);
  eq("null resta null", vuoti.vendor, null);
  eq("stringa vuota resta vuota", vuoti.notes, "");
  eq("zero viene comunque cifrato", isEncrypted(vuoti.amount), true);

  // --- Niente doppia cifratura ------------------------------------------------
  const due = await encryptRow("transactions", enc, key);
  eq("ri-cifrare non raddoppia", due.vendor, enc.vendor);

  // --- Migrazione: il chiaro passa intatto SOLO dove e' lecito ---------------
  // In lettura no: un valore in chiaro al posto di un involucro sarebbe un dato
  // iniettato dal server, e mostrarlo per buono e' peggio che fermarsi.
  await throws("in lettura il chiaro viene rifiutato",
    () => decryptRow("transactions",
      { vendor: "Vecchio in chiaro", amount: "12.5", notes: null }, key));
  const misto = await decryptRow("transactions",
    { vendor: "Vecchio in chiaro", amount: "12.5", notes: null }, key, true);
  eq("testo in chiaro passa", misto.vendor, "Vecchio in chiaro");
  eq("numero in chiaro passa", misto.amount, "12.5");
  eq("null passa", misto.notes, null);

  // --- Chiave sbagliata: si FERMA, non inventa numeri ------------------------
  await throws("chiave sbagliata → interrompe",
    () => decryptRow("transactions", enc, other));
  try {
    await decryptRow("transactions", enc, other);
  } catch (e) {
    eq("l'errore dice dove", /transactions\./.test(e.message), true);
  }

  // --- Altre tabelle ----------------------------------------------------------
  const cat = await encryptRow("categories",
    { id: "c1", name: "Salute", kind: "expense", color: "#fff" }, key);
  eq("categoria: nome cifrato", isEncrypted(cat.name), true);
  eq("categoria: kind intatto", cat.kind, "expense");
  eq("categoria: colore intatto", cat.color, "#fff");

  const bud = await encryptRow("budgets",
    { id: "b1", month_key: "2026-03", amount: 300, period: "monthly" }, key);
  eq("budget: importo cifrato", isEncrypted(bud.amount), true);
  eq("budget: month_key intatto", bud.month_key, "2026-03");
  eq("budget: period intatto", bud.period, "monthly");

  const sm = await encryptRow("scan_memory",
    { id: "s1", fingerprint: "IT01234567890", account_id: "a1" }, key);
  eq("scansioni: impronta cifrata", isEncrypted(sm.fingerprint), true);

  const ass = await encryptRow("investment_assets",
    { id: "a1", symbol: "VWCE", name: "Vanguard FTSE All-World",
      last_price: 128.4, manual_price: null }, key);
  eq("titoli: simbolo cifrato", isEncrypted(ass.symbol), true);
  eq("titoli: prezzo di mercato IN CHIARO", ass.last_price, 128.4);

  // --- Liste ------------------------------------------------------------------
  const lista = await encryptRows("transactions",
    [{ amount: 1 }, { amount: 2 }], key);
  const rilista = await decryptRows("transactions", lista, key);
  eq("liste andata e ritorno", rilista.map((r) => r.amount), ["1", "2"]);

  // --- Riconoscere il cifrato senza chiavi ------------------------------------
  // Decide fra "mostra una spiegazione" e "mostra involucri al posto degli
  // importi". Sbagliare in un verso blocca l'app a chi non ha mai cifrato;
  // nell'altro rimette in circolo i saldi a NaN.
  eq("in chiaro → non sembra cifrato",
     looksEncrypted("transactions", [{ amount: "12.50", vendor: "Conad" }]), false);
  eq("una sola riga cifrata basta",
     looksEncrypted("transactions", [{ amount: "12.50" }, { amount: lista[0].amount }]), true);
  eq("nessuna riga → niente da bloccare", looksEncrypted("transactions", []), false);
  eq("campi vuoti o assenti → non sembra cifrato",
     looksEncrypted("vendors", [{ name: "", notes: null }]), false);
  eq("guarda i campi GIUSTI della tabella",
     looksEncrypted("budgets", [{ id: lista[0].amount, amount: "300" }]), false);

  // --- A LOTTI: l'ordine non si mescola ---------------------------------------
  // La decifratura gira a lotti da 200 perche' farle tutte insieme uccideva il
  // processo del WebView sul telefono. Se i lotti si ricomponessero fuori
  // ordine, i movimenti si scambierebbero gli importi fra loro — un difetto
  // silenzioso e disastroso: nessun errore, solo cifre sbagliate.
  const molte = [];
  for (let i = 0; i < 500; i++) {
    molte.push({ vendor: `Negozio ${i}`, amount: String(i + 0.5), notes: `nota ${i}` });
  }
  const cifrate = await encryptRows("transactions", molte, key);
  eq("500 righe cifrate (oltre due lotti)", cifrate.length, 500);
  eq("tutte davvero cifrate", cifrate.every((r) => isEncrypted(r.amount)), true);
  const tornate = await decryptRows("transactions", cifrate, key);
  eq("tornano tutte", tornate.length, 500);
  const appaiate = tornate.every(
    (r, i) => r.vendor === molte[i].vendor && r.amount === molte[i].amount && r.notes === molte[i].notes
  );
  eq("ogni riga torna al suo posto, importo compreso", appaiate, true);
  // Il confine fra un lotto e l'altro e' il punto in cui un fuori-di-uno si
  // nasconderebbe: si controlla esplicitamente.
  eq("riga 199 (fine primo lotto)", tornate[199].amount, "199.5");
  eq("riga 200 (inizio secondo lotto)", tornate[200].amount, "200.5");
  eq("riga 400 (inizio terzo lotto)", tornate[400].amount, "400.5");

  console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
  process.exit(failures ? 1 : 0);
})();
JS

cd "$OUT" && node run.cjs
