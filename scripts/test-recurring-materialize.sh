#!/bin/sh
# =============================================================================
# test-recurring-materialize.sh — due generazioni in parallelo, una spesa sola.
# =============================================================================
# Due generazioni che leggono lo stato PRIMA che l'altra abbia scritto
# calcolano le stesse occorrenze. In dev succede a ogni avvio (StrictMode monta
# l'effetto due volte), altrove quando un refresh() o un ricorrente nuovo
# incrociano il caricamento. Nel cloud l'indice (series_id, date) rifiuta il
# secondo insert; in locale deve farlo LocalRepository, sennò ogni spesa
# ricorrente compare due volte in saldi, report e budget.
# Uso: sh scripts/test-recurring-materialize.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-rm-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
# Un tsconfig che eredita quello del progetto: serve l'alias `@/`, che dalla
# riga di comando tsc non accetta.
cat > "$OUT/tsconfig.json" <<'EOF'
{ "extends": "../tsconfig.json",
  "compilerOptions": { "noEmit": false, "incremental": false, "module": "commonjs",
    "moduleResolution": "node", "target": "es2020", "rootDir": "../src", "outDir": "." },
  "include": [],
  "files": ["../src/lib/recurring-materialize.ts", "../src/lib/storage/local.ts"] }
EOF
node_modules/.bin/tsc -p "$OUT/tsconfig.json"

cat > "$OUT/run.cjs" <<'JS'
// Il repository locale importa Capacitor: in Node bastano due finte, perché
// qui non è nativo e nessun movimento porta un'immagine.
const Module = require("module");
const realLoad = Module._load;
Module._load = function (req, ...rest) {
  if (req === "@/lib/native") return { isNative: () => false };
  if (req === "@capacitor/filesystem") return { Filesystem: {}, Directory: {}, Encoding: {} };
  return realLoad.call(this, req, ...rest);
};
const mem = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  },
};

const { materializeDue } = require("./lib/recurring-materialize.js");
const { pendingWork } = require("./lib/recurring-rules.js");
const { LocalRepository, LOCAL_STATE_KEY } = require("./lib/storage/local.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

const TS = "2026-01-01T00:00:00Z";
const rule = (id, startDate) => ({
  id, kind: "expense", accountId: "acc1", categoryId: null, vendorId: "v0",
  vendor: "Sconosciuto", amount: 10, notes: "", frequency: "monthly",
  startDate, endDate: null, active: true, createdAt: TS, updatedAt: TS,
});
// Nessuna occorrenza ancora scritta: come il seme della segnalazione.
const seed = (transactions = []) => mem.set(LOCAL_STATE_KEY, JSON.stringify({
  accounts: [{ id: "acc1", name: "Principale", initialBalance: 0, createdAt: TS, updatedAt: TS }],
  categories: [],
  vendors: [{ id: "v0", name: "Sconosciuto", color: null, notes: null, isSystem: true, createdAt: TS, updatedAt: TS }],
  transactions, budgets: [], portfolios: [], investmentAssets: [],
  investmentTransactions: [], scanMemory: [],
  recurringRules: [rule("affitto", "2026-01-05"), rule("palestra", "2026-02-20"), rule("netflix", "2026-03-12")],
}));
const stored = () => JSON.parse(mem.get(LOCAL_STATE_KEY)).transactions.filter((t) => t.seriesId);
const keys = (rows) => rows.map((t) => `${t.seriesId}@${t.date}`);
const unique = (rows) => new Set(keys(rows)).size;

(async () => {
  const repo = new LocalRepository();
  seed();
  const N = pendingWork((await repo.load()).recurringRules, []).length;
  eq("il seme ha occorrenze da generare", N > 0, true);

  // --- la segnalazione: due generazioni sullo STESSO stato -----------------
  {
    const s = await repo.load();
    const [a, b] = await Promise.all([materializeDue(repo, s), materializeDue(repo, s)]);
    eq("stesso stato x2 → ogni occorrenza una volta", stored().length, N);
    eq("nessuna coppia (regola, data) doppia", unique(stored()), stored().length);
    // Lo stato mostrato deve essere quello salvato: un id che non esiste su
    // disco è un movimento che non si può modificare né eliminare davvero.
    const ids = new Set(stored().map((t) => t.id));
    for (const [nome, st] of [["prima", a], ["seconda", b]]) {
      const rows = st.transactions.filter((t) => t.seriesId);
      eq(`${nome}: mostra N occorrenze`, rows.length, N);
      eq(`${nome}: tutte con un id salvato`, rows.filter((t) => !ids.has(t.id)).length, 0);
    }
  }

  // --- avvio in dev: l'effetto parte due volte, ognuno col suo caricamento --
  {
    seed();
    const avvio = async () => materializeDue(repo, await repo.load());
    const [a, b] = await Promise.all([avvio(), avvio()]);
    eq("due avvii insieme → ogni occorrenza una volta", stored().length, N);
    const ids = (rows) => rows.filter((t) => t.seriesId).map((t) => t.id).sort();
    eq("mostrato = salvato (secondo avvio)", ids(b.transactions), ids(stored()));
    eq("mostrato = salvato (primo avvio)", ids(a.transactions), ids(stored()));
    await avvio();
    eq("un terzo giro non aggiunge niente", stored().length, N);
  }

  // --- la rete, riga per riga ------------------------------------------------
  {
    seed([{ id: "t1", seriesId: "affitto", date: "2026-01-05", kind: "expense",
            accountId: "acc1", vendorId: "v0", vendor: "Sconosciuto", amount: 10 }]);
    const row = (id, seriesId, date) => ({ id, seriesId, date, kind: "expense",
      accountId: "acc1", vendorId: "v0", vendor: "Sconosciuto", amount: 10 });
    const got = await repo.bulkInsertTransactions([
      row("t2", "affitto", "2026-01-05"),  // stessa occorrenza di t1: rifiutata
      row("t3", "affitto", "2026-02-05"),  // nuova
      row("t4", "affitto", "2026-02-05"),  // doppia nello stesso lotto
      row("t5", null, "2026-01-05"),       // non ricorrente: nessun vincolo
      row("t6", null, "2026-01-05"),
    ]);
    eq("passano solo le righe nuove", got.map((t) => t.id), ["t3", "t5", "t6"]);
    eq("su disco una per occorrenza",
       JSON.parse(mem.get(LOCAL_STATE_KEY)).transactions.map((t) => t.id).sort(),
       ["t1", "t3", "t5", "t6"]);
  }

  console.log("");
  if (failures === 0) console.log("All green");
  else { console.log(`${failures} test falliti`); process.exit(1); }
})();
JS
node "$OUT/run.cjs"
