#!/bin/sh
# =============================================================================
# test-label-publish.sh — i nomi delle mie categorie arrivano al gruppo.
# =============================================================================
# I nomi di categorie e fornitori sono cifrati con la chiave PERSONALE del
# proprietario: al gruppo li porta solo il suo dispositivo (`publishMyLabels`),
# scrivendo in `group_labels` a nome suo. Il server accetta la riga solo se
# `owner_user_id` è chi è collegato.
#
# Il 22 settembre l'app firmava con l'uid dell'account di PRIMA: uscendo e
# rientrando con un altro account l'app non si riavvia, e l'uid restava in
# memoria. Tre accessi, tre 403, e i nomi di 14 categorie non arrivavano mai.
#
# Qui il server è finto ma rifiuta come quello vero, e i due account si
# alternano nella stessa app, come sul telefono.
#
# Seconda metà: l'ADOZIONE. Chi modifica il conto di un altro può creargli una
# categoria o un fornitore, ma senza la sua chiave il nome resta vuoto e vive
# nel dizionario di gruppo finché il telefono del proprietario non lo richiude.
# Uso: sh scripts/test-label-publish.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-labels-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT

cat > "$OUT/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "module": "commonjs", "target": "es2022", "moduleResolution": "node",
    "esModuleInterop": true, "skipLibCheck": true, "outDir": "js", "rootDir": "..",
    "baseUrl": "..", "paths": { "@/*": ["src/*"] }
  },
  "files": ["../src/lib/groups/group-crypto.ts"]
}
JSON
node_modules/.bin/tsc -p "$OUT/tsconfig.json"

# Rete e portachiavi del telefono sostituiti da due finti; la crittografia è
# quella VERA.
GC="$OUT/js/src/lib/groups/group-crypto.js"
sed -i '' \
  -e 's#require("@/lib/supabase/client")#require("../../../../client.cjs")#' \
  -e 's#require("@/lib/crypto-session")#require("../../../../session.cjs")#' \
  -e 's#require("@/lib/crypto")#require("../crypto")#' "$GC"

cat > "$OUT/session.cjs" <<'JS'
let ks = null;
module.exports = { getKeySession: () => ks, __set: (v) => { ks = v; } };
JS

cat > "$OUT/client.cjs" <<'JS'
// Un Supabase finto con le regole che contano: ognuno legge e scrive solo le
// PROPRIE righe, e una riga di `group_labels` passa solo se è firmata da chi è
// collegato. Le query sono catene come quelle vere (select/eq/in/update).
const db = { current: null, users: {}, labels: [], written: [], reads: [], afterSelect: null };
const mine = () => db.users[db.current] ?? {};
function query(table) {
  const filters = [];
  let update = null;
  const rows = () => (table === "group_labels" ? db.labels : mine()[table] ?? []);
  const match = (r) =>
    filters.every(([col, val, how]) => (how === "in" ? val.includes(r[col]) : r[col] === val));
  const run = () => {
    db.reads.push(table);
    const hit = rows().filter(match);
    if (update) {
      for (const r of hit) Object.assign(r, update);
      return { data: hit.map((r) => ({ id: r.id })), error: null };
    }
    const out = { data: hit.map((r) => ({ ...r })), error: null };
    if (db.afterSelect) { const f = db.afterSelect; db.afterSelect = null; f(); }
    return out;
  };
  const q = {
    select: () => q,
    eq: (col, val) => (filters.push([col, val]), q),
    in: (col, val) => (filters.push([col, val, "in"]), q),
    update: (p) => ((update = p), q),
    maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
    then: (ok, ko) => Promise.resolve(run()).then(ok, ko),
    upsert: async (list) => {
      if (list.some((r) => r.owner_user_id !== db.current)) {
        return { error: { message: "new row violates row-level security policy (403)" } };
      }
      db.written.push(...list);
      return { error: null };
    },
  };
  return q;
}
const client = {
  auth: {
    getSession: async () => ({
      data: { session: db.current ? { user: { id: db.current } } : null },
    }),
  },
  rpc: async (fn) =>
    fn === "fv_my_shared_label_ids"
      ? { data: mine().allowed ?? [], error: null }
      : { data: [], error: null },
  from: query,
};
module.exports = { createClient: () => client, __db: db };
JS

cat > "$OUT/run.cjs" <<'JS'
const { publishMyLabels, adoptPendingNames } = require("./js/src/lib/groups/group-crypto.js");
const { generateDek, encryptText, decryptText, exportDek } = require("./js/src/lib/crypto.js");
const { __set: setKeys } = require("./session.cjs");
const { __db: db } = require("./client.cjs");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};
console.warn = () => {}; // il nome rotto qui sotto lo segnala: previsto

(async () => {
  const groupKey = await generateDek();
  const annaKey = await generateDek();
  const grecoKey = await generateDek();
  const cat = (id, name, key) => encryptText(name, key).then((enc) => ({ id, name: enc }));

  db.users.anna = {
    categories: [await cat("a1", "Spesa", annaKey)],
    allowed: [{ kind: "category", entity_id: "a1" }],
  };
  db.users.greco = {
    categories: [
      await cat("g1", "Casa", grecoKey),
      // Un nome che non si apre con la sua chiave: non deve fermare gli altri.
      { id: "g2", name: await encryptText("Altro", annaKey) },
      await cat("g3", "Auto", grecoKey),
      // Non condivisa: non va né letta né pubblicata.
      await cat("g4", "Terapia", grecoKey),
    ],
    allowed: ["g1", "g2", "g3"].map((id) => ({ kind: "category", entity_id: id })),
  };

  // -- 1. Anna accede e pubblica ----------------------------------------------
  db.current = "anna";
  setKeys({ personal: annaKey });
  eq("1 Anna pubblica il suo nome", await publishMyLabels("G", groupKey), 1);
  eq("1b firmato da Anna", db.written.map((r) => r.owner_user_id), ["anna"]);

  // -- 2. 🔴 Anna esce, entra Greco, SENZA riavviare l'app ---------------------
  db.written.length = 0;
  db.current = "greco";
  setKeys({ personal: grecoKey });
  let n = -1;
  try {
    n = await publishMyLabels("G", groupKey);
  } catch (e) {
    console.error(`     rifiutato: ${e.message}`);
  }
  eq("2 Greco pubblica dopo Anna, nella stessa app", n, 2);
  eq("2b ogni riga firmata da Greco", db.written.map((r) => r.owner_user_id), ["greco", "greco"]);
  const nomi = await Promise.all(db.written.map((r) => decryptText(r.label_enc, groupKey)));
  eq("2c i nomi arrivano leggibili col gruppo", nomi, ["Casa", "Auto"]);
  eq("2d un nome rotto salta solo lui", db.written.some((r) => r.entity_id === "g2"), false);
  eq("2e una categoria non condivisa resta fuori", db.written.some((r) => r.entity_id === "g4"), false);

  // -- 3. Già pubblicati: niente da riscrivere ---------------------------------
  db.written.length = 0;
  const gia = new Map([["category:g1", "Casa"], ["category:g3", "Auto"]]);
  eq("3 al giro dopo non si riscrive niente", await publishMyLabels("G", groupKey, gia), 0);

  // -- 4. Senza nessuno collegato non si firma a nome di nessuno ----------------
  db.current = null;
  eq("4 senza sessione non parte niente", await publishMyLabels("G", groupKey), 0);

  // -- 5. 🔴 Adozione: Anna crea «Palestra» nei dati di Greco ------------------
  // Anna non ha la chiave di Greco: la riga nasce col nome vuoto, e il nome sta
  // nel dizionario, chiuso con la chiave di gruppo. Il telefono di Greco lo
  // prende e lo richiude con la SUA chiave.
  const lab = async (kind, id, name) => ({
    group_id: "G", kind, entity_id: id, owner_user_id: "greco",
    label_enc: await encryptText(name, groupKey),
  });
  db.users.greco.categories.push({ id: "n1", user_id: "greco", name: "" });
  db.users.greco.categories.push({ id: "n2", user_id: "greco", name: "" });
  db.users.greco.categories.push({ id: "n3", user_id: "greco", name: "" });
  db.users.greco.vendors = [{ id: "v1", user_id: "greco", name: "" }];
  for (const r of db.users.greco.categories) r.user_id = "greco";
  db.labels.push(await lab("category", "n1", "Palestra"));
  db.labels.push(await lab("category", "n3", "Veterinario"));
  db.labels.push(await lab("vendor", "v1", "Decathlon"));
  db.users.greco.group_keys = [{
    group_id: "G",
    wrapped_key: null,
    wrapped_for_self: await encryptText(await exportDek(groupKey), grecoKey),
  }];
  db.current = "greco";
  setKeys({ personal: grecoKey });
  // Mentre il telefono di Greco legge, Greco rinomina n3 a mano: il nome che
  // ha scelto lui non va sovrascritto.
  const rinominata = await encryptText("Scelto da Greco", grecoKey);
  let giro = 0;
  db.afterSelect = () => {
    if (++giro === 1) {
      const n3 = db.users.greco.categories.find((c) => c.id === "n3");
      n3.name = rinominata;
    }
  };
  const adottate = await adoptPendingNames("G");
  const nomeDi = async (table, id) => {
    const r = db.users.greco[table].find((x) => x.id === id);
    return r.name ? decryptText(r.name, grecoKey) : "";
  };
  eq("5 adottate categoria e fornitore", adottate, 2);
  eq("5b la categoria ha il nome, chiuso con la chiave di Greco",
     await nomeDi("categories", "n1"), "Palestra");
  eq("5c anche il fornitore", await nomeDi("vendors", "v1"), "Decathlon");
  eq("5d senza etichetta resta in attesa", await nomeDi("categories", "n2"), "");
  eq("5e un nome scelto nel frattempo non si tocca",
     await nomeDi("categories", "n3"), "Scelto da Greco");
  eq("5f le altre righe restano com'erano", await nomeDi("categories", "g1"), "Casa");

  // -- 6. Il caso di tutti i giorni: niente da adottare, niente altre letture -
  db.users.greco.categories = db.users.greco.categories.filter((c) => c.id !== "n2");
  db.reads.length = 0;
  eq("6 niente da adottare", await adoptPendingNames("G"), 0);
  eq("6b senza leggere chiavi né dizionario",
     db.reads.filter((t) => t === "group_keys" || t === "group_labels"), []);

  // -- 7. Anna non adotta le righe di Greco ------------------------------------
  db.users.greco.categories.push({ id: "n4", user_id: "greco", name: "" });
  db.labels.push(await lab("category", "n4", "Casa al mare"));
  db.current = "anna";
  setKeys({ personal: annaKey });
  eq("7 le righe altrui non si toccano", await adoptPendingNames("G"), 0);
  db.current = "greco";
  eq("7b restano per Greco", await nomeDi("categories", "n4"), "");

  console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
  process.exit(failures === 0 ? 0 : 1);
})();
JS

node "$OUT/run.cjs"
